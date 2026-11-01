# VeriDoc Mobile (Expo + TypeScript)

Aplikasi Android untuk role **Mahasiswa**. Sprint 9 baru berisi API client + satu layar uji sementara; layar login final dibuat di Sprint 10.

## Prasyarat

- Node.js 20+ (diuji dengan Node 24.16.0)
- Aplikasi **Expo Go** di HP Android, atau emulator Android
- Backend VeriDoc berjalan dan listen di `0.0.0.0:3001` (default Docker Compose: `0.0.0.0:3001->3001/tcp`)

## 1. Konfigurasi API URL

```bash
cd mobile
cp .env.example .env
```

Isi `EXPO_PUBLIC_API_URL` sesuai klien:

| Klien | Nilai | Catatan |
|---|---|---|
| HP fisik + Expo Go | `http://<IP-LAN-laptop>:3001/api` | HP & laptop harus di Wi-Fi yang sama. Cari IP dengan `ipconfig` (Windows) / `ip addr` (Linux/macOS). Windows Firewall harus mengizinkan port 3001. |
| Emulator Android (AVD) | `http://10.0.2.2:3001/api` | `10.0.2.2` = alias localhost mesin host dari dalam emulator. |

`.env` **tidak** di-commit (lihat `.gitignore`); `.env.example` yang di-commit hanya berisi placeholder.
Nilai env dibaca saat bundling, jadi **restart `npx expo start` setelah mengubah `.env`**.

Uji cepat dari HP: buka `http://<IP-LAN-laptop>:3001/api/health` di browser HP — harus muncul `{"success":true,...}`.

## 2. Jalankan

```bash
cd mobile
npm install
npx expo start          # scan QR dengan Expo Go (HP fisik)
# atau
npx expo start --android  # emulator/HP yang terhubung lewat adb
```

## 3. Struktur

```
mobile/
├── app.json               # konfigurasi Expo
├── src/
│   ├── app/               # route Expo Router
│   │   ├── _layout.tsx    # AuthProvider + guard (Stack.Protected)
│   │   ├── (auth)/
│   │   │   ├── _layout.tsx
│   │   │   └── login.tsx  # layar masuk
│   │   ├── (tabs)/
│   │   │   ├── _layout.tsx  # 4 tab: Beranda, Pengajuan, Notifikasi, Profil
│   │   │   ├── index.tsx    # Beranda
│   │   │   ├── pengajuan.tsx
│   │   │   ├── notifikasi.tsx
│   │   │   └── profil.tsx
│   │   └── dev.tsx        # layar uji API (dev-only)
│   ├── api/
│   │   ├── client.ts      # axios + header X-Client-Type + single-flight refresh
│   │   └── auth.ts        # login / refresh / logout / me
│   ├── auth/
│   │   └── tokenStorage.ts
│   ├── components/
│   │   └── LogView.tsx
│   ├── constants/
│   │   └── config.ts      # EXPO_PUBLIC_API_URL
│   └── utils/
│       └── redact.ts      # masking token untuk log
```

## 4. Penyimpanan token

- **Refresh token** → `expo-secure-store` (key `veridoc_refresh_token`).
- **Access token** → variabel modul di `src/auth/tokenStorage.ts`, **hanya di memori**. Tidak pernah ditulis ke SecureStore/AsyncStorage; hilang saat aplikasi ditutup.
- Backend tidak memutar refresh token; `POST /auth/refresh` mengembalikan access token baru saja.

## 5. Refresh otomatis

`src/api/client.ts`:

- Semua request membawa `X-Client-Type: mobile`.
- Request interceptor menempelkan `Authorization: Bearer <access token>` dari memori.
- Response interceptor: pada **401** untuk semua endpoint **kecuali `/auth/login` dan `/auth/refresh`**, panggil refresh **sekali** (single-flight: request paralel menunggu promise yang sama), simpan access token baru, lalu ulangi request asli **satu kali**.
- Kalau refresh **ditolak server** (401/403): token lokal dihapus dan listener `session expired` dipanggil.
- Kalau gagal karena **jaringan/timeout** (tidak ada respons): token **tidak** dihapus (lihat `src/utils/apiError.ts`).
- `getRefreshCallCount()` mengekspos jumlah panggilan refresh (dipakai layar `/dev`).

## 6. Layar aplikasi & rute

| URL | Layar |
|---|---|
| `/login` | layar masuk (email + password, toggle tampil, validasi klien, indikator saat request) |
| `/` | Beranda: sapaan nama + email (konten asli menyusul) |
| `/pengajuan`, `/notifikasi` | tab placeholder "Segera hadir" |
| `/profil` | Profil: Nama, Email, Role, versi aplikasi, tombol **Keluar** (dengan dialog konfirmasi), pull-to-refresh |
| `/dev` | layar uji API, hanya build development |

Guard ada di `src/app/_layout.tsx` memakai `Stack.Protected` (`expo-router` 58). Layar dengan guard `false` tetap terdaftar di navigator tetapi merender `<Redirect href={redirectTo}>`, sehingga deep link ke rute terproteksi dialihkan ke `redirectTo`. Back Android dari tab pertama menutup aplikasi karena root stack hanya berisi satu grup aktif.

**Aturan `redirectTo`:** `redirectTo` pada `Stack.Protected` harus menunjuk ke rute yang **TIDAK** ikut terblokir oleh guard yang sama; jika tidak, terjadi loop (`Maximum update depth exceeded`). Contoh benar: guard `(auth)` (aktif saat authenticated) → `redirectTo="/"` (di `(tabs)` yang sedang aktif); guard `(tabs)` (aktif saat unauthenticated) → `redirectTo="/login"` (di `(auth)` yang sedang aktif).

Catatan: tipe rute (`typedRoutes`) dihasilkan di `.expo/types` (gitignored). Jalankan `npx expo start` atau `npx expo export` sekali sebelum `npx tsc --noEmit` pada clone baru.

Profil memakai data dari `GET /auth/me` (`name`, `email`, `role`) dan `Constants.expoConfig.version`. NIM/program studi belum ditampilkan karena tidak ada di model `User`/`/auth/me`. Pull-to-refresh memanggil `refreshUser()` di `AuthContext` — hanya memperbarui `user`, tidak mengubah `status` — dan bila gagal karena jaringan hanya menampilkan pesan tanpa menghapus sesi.

## 7. Komponen state & tema

- Tema terpusat: `src/constants/theme.ts` (warna, spasi, radius, tipografi) — nilai dari tampilan yang sudah ada, tanpa dark mode.
- `src/components/`: `LoadingView`, `ErrorView` (pesan + "Coba lagi"), `EmptyView` (ikon + pesan), `OfflineBanner`.
- `SessionLoadingView`/`SessionErrorView` kini pembungkus tipis di atas `LoadingView`/`ErrorView` (satu implementasi).
- **OfflineBanner** hanya di grup `(tabs)` (`src/app/(tabs)/_layout.tsx`), deteksi `NetInfo.isConnected` (bukan `isInternetReachable` — di Wi-Fi tanpa internet hasilnya bisa salah). Safe area atas dihormati via `useSafeAreaInsets`.
- `mapApiError()` di `src/utils/apiError.ts`: pemetaan pesan Indonesia (jaringan/timeout, 401, 403, 404, 400/422 dengan pesan server, 5xx, tak dikenal). `mapLoginError` tetap dipakai layar login.
- Layar `/dev` punya bagian "Komponen state" untuk melihat keempat komponen + pratinjau banner tanpa data nyata (khusus mode dev).

Sesi disimpan lewat `AuthContext` (`src/auth/AuthContext.tsx`):

- Bootstrap saat aplikasi dibuka: refresh token di SecureStore → `POST /auth/refresh` → `GET /auth/me` → hanya role `mahasiswa` yang diterima.
- Bila jaringan gagal saat bootstrap, token **tidak** dihapus dan layar menampilkan pesan + tombol **Coba lagi**.
- "Session expired" dari API client hanya membersihkan state lokal (tanpa memanggil endpoint logout).
- Logout memanggil `POST /auth/logout` lalu menghapus token; jika request gagal, sesi lokal tetap dibersihkan.

### Layar uji API (dev-only)

Layar uji Sprint 9 dipindah ke `src/app/dev.tsx`, hanya bisa dibuka lewat rute `/dev` (mis. `veridoc://dev`) dan **hanya pada build development** — di build rilis, `/dev` langsung redirect ke `/`. Login di layar ini memakai `api/auth` langsung sehingga **tidak** memperbarui `AuthContext`.

Tombol: **Login**, **Panggil /me**, **Hapus access token (simulasi kedaluwarsa)**, **Panggil /me 3x paralel (reset counter)**, **Bersihkan log + counter**.

## 7. Typecheck & lint

```bash
npx tsc --noEmit
npx expo lint
```
