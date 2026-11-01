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
│   │   ├── _layout.tsx
│   │   └── index.tsx      # layar uji sementara (bukan login final)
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
- Kalau refresh gagal: token lokal dihapus dan listener `session expired` dipanggil.
- `getRefreshCallCount()` mengekspos jumlah panggilan refresh (dipakai layar uji).

## 6. Layar uji sementara

Tombol di layar `index.tsx`:

1. **Login** — kirim email/password (tidak ada kredensial di kode).
2. **Panggil /me** — `GET /api/auth/me` dengan Bearer.
3. **Hapus access token (simulasi kedaluwarsa)** — menghapus access token dari memori.
4. **Panggil /me 3x paralel (reset counter)** — mereset penghitung refresh lalu memanggil `/me` 3x bersamaan.
5. **Bersihkan log + counter**.

## 7. Typecheck & lint

```bash
npx tsc --noEmit
npx expo lint
```
