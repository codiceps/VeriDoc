# Sprint 10 — Verifikasi Task 10.1 (AuthContext + layar login/logout)

Branch: `feature/android-mobile`. Tidak ada perubahan backend, Docker, atau frontend web. Tidak ada dependency baru.

Ringkasan: login/logout mobile untuk role Mahasiswa, bootstrap sesi dari refresh token SecureStore, penanganan offline yang tidak menghapus token, dan layar uji Sprint 9 dipindah ke rute dev-only `/dev`.

## 1. Rencana yang disetujui

- `AuthContext` (Context + hooks) dengan state `loading | authenticated | unauthenticated`, `user`, `bootstrapError`, fungsi `login`, `logout`, `retryBootstrap`.
- Bootstrap: refresh token ada → `refreshAccessToken()` → `GET /auth/me` → hanya `role === 'mahasiswa'`. Token dihapus **hanya** bila server menolak (401/403) atau role salah; kegagalan jaringan membiarkan token + menampilkan layar "Coba lagi".
- Login: email + password (toggle tampil/sembunyi), validasi klien, tombol nonaktif + indikator, pesan Indonesia (401/403/429/jaringan), cek ulang role mahasiswa di klien.
- Logout: POST `/auth/logout` lalu bersihkan token + state; request gagal tetap membersihkan sesi lokal. `DELETE /api/device-tokens` **ditunda ke Sprint 12**.
- Session expired dari API client → reset state lokal tanpa memanggil endpoint.
- `/dev` (layar uji lama): tanpa tautan dari alur normal, redirect ke `/` bila `!__DEV__`.

## 2. File yang berubah

| File | Status | Keterangan |
|---|---|---|
| `mobile/src/auth/AuthContext.tsx` | baru | Provider + `useAuth()`; bootstrap, login, logout, retry, session-expired handler |
| `mobile/src/utils/apiError.ts` | baru | `isNetworkError`, `isServerRejection`, `mapLoginError`, konstanta pesan |
| `mobile/src/app/dev.tsx` | baru | Layar uji Sprint 9 dipindah; hanya `setDebugLogger`; redirect bila `!__DEV__` |
| `mobile/src/app/index.tsx` | diubah | Layar login + Beranda sementara (nama, email, Keluar) |
| `mobile/src/app/_layout.tsx` | diubah | Bungkus `AuthProvider`, daftarkan rute `index` + `dev` |
| `mobile/src/api/client.ts` | diubah minimal | Hapus token/`session expired` hanya pada 401/403 (lihat §3) |
| `mobile/README.md` | diubah | Bagian layar aplikasi, perilaku offline, rute `/dev` |

Tidak berubah: `api/auth.ts`, `auth/tokenStorage.ts`, backend, Docker, web.

## 3. Perubahan `mobile/src/api/client.ts` (dipisah)

Sebelumnya `refreshAccessToken()` memanggil `clearTokens()` + `sessionExpiredHandler` pada **semua** kegagalan (termasuk jaringan mati). Sekarang hanya pada penolakan server:

```diff
diff --git a/mobile/src/api/client.ts b/mobile/src/api/client.ts
index bacaa79..5b9634a 100644
--- a/mobile/src/api/client.ts
+++ b/mobile/src/api/client.ts
@@ -8,6 +8,7 @@ import {
   setAccessToken,
 } from '@/auth/tokenStorage';
 import { redactTokensInText } from '@/utils/redact';
+import { isServerRejection } from '@/utils/apiError';
 
 type RetriableConfig = InternalAxiosRequestConfig & {
   _retry?: boolean;
@@ -112,8 +113,15 @@ export async function refreshAccessToken(): Promise<string> {
     } catch (err) {
       const message = err instanceof Error ? err.message : 'gagal';
       log(`↻ refresh #${callNo} gagal: ${message}`);
-      await clearTokens();
-      sessionExpiredHandler?.();
+
+      // Token hanya dihapus bila server menolak sesi (401/403). Kegagalan jaringan
+      // (tanpa respons, timeout) tidak boleh menghapus refresh token yang valid.
+      if (isServerRejection(err)) {
+        await clearTokens();
+        sessionExpiredHandler?.();
+      } else {
+        log(`↻ refresh #${callNo}: bukan penolakan server, token dipertahankan`);
+      }
       throw err;
     }
   })().finally(() => {
@@ -143,8 +151,10 @@ client.interceptors.response.use(
     // Request paralel bisa menerima 401 setelah request lain selesai refresh.
     // Kalau access token di memori sudah berubah sejak request ini dikirim,
     // cukup retry dengan token baru tanpa memicu refresh tambahan.
+    // `_authTokenUsed` boleh null (request dikirim tanpa access token), jadi jangan
+    // memakai cek truthiness: yang penting token saat ini sudah berbeda.
     const currentToken = getAccessToken();
-    if (currentToken && config._authTokenUsed && currentToken !== config._authTokenUsed) {
+    if (currentToken && config._authTokenUsed !== currentToken) {
       log(`↻ ${config.method?.toUpperCase()} ${config.url}: access token sudah diperbarui, retry tanpa refresh tambahan`);
       config.headers.Authorization = `Bearer ${currentToken}`;
       return client.request(config);
```

Retry dibatasi satu kali per request oleh flag `_retry` (dipasang sebelum retry, dan dicek di awal handler 401):

```ts
const shouldRefresh = !!config && status === 401 && !config._retry && !isNoRefreshPath(config.url);
if (!shouldRefresh) {
  return Promise.reject(error);
}

config._retry = true;
```

Catatan: perbaikan ikutan satu baris pada dedupe retry paralel (`config._authTokenUsed !== currentToken`, tanpa cek truthiness). Tanpa ini, request paralel yang dikirim tanpa access token bisa memicu refresh kedua setelah refresh pertama selesai — terlihat pada harness §5 (S4). Ini memperbaiki regresi laten dari Task 9.3, bukan perilaku baru.

## 4. Pemeriksaan statis & bundling

```text
$ cd mobile && npx tsc --noEmit
npm notice run mobile@1.0.0 npx
npm notice run tsc --noEmit
exit=0

$ cd mobile && npx expo lint        # npx eslint .
npm notice run mobile@1.0.0 npx
npm notice run eslint .
exit=0
```

```text
$ cd mobile && npx expo export --platform android
env: load .env
env: export EXPO_PUBLIC_API_URL
Using src/app as the root directory for Expo Router.
React Compiler enabled
Starting Metro Bundler
Android Bundled 14225ms node_modules\expo-router\entry.js (1327 modules)
› Assets (27):
node_modules\@expo-google-fonts\material-symbols\400Regular\MaterialSymbols_400Regular.ttf (973KB)
...
node_modules\expo-router\assets\sitemap.png (465B)
node_modules\expo-router\assets\unmatched.png (4.8KB)
› android bundles (1):
_expo/static/js/android/entry-dd30845cec8faa3980755a4da8c561e8.hbc (3MB)
› Files (1):
metadata.json (1.9KB)
Exported: dist
exit=0
```

## 5. Uji headless (harness Node)

Harness berada **di luar repo** (`D:/tmp/vd_mobile_harness`): modul TS aplikasi dikompilasi apa adanya, `expo-secure-store` diganti stub in-memory, backend nyata `http://localhost:3001/api` (container Docker, PG15). Ini bukan uji HP.

```text
$ node run.js      # login, /me, refresh-retry, 3x paralel, token ditolak, mapLoginError

=== S1 LOGIN ===
[app] → POST /auth/login
[app] ← 200 /auth/login
[app] login OK role=mahasiswa email=mahasiswa@test.com

=== S2 GET /me (token di memori) ===
[app] → GET /auth/me
[app] ← 200 /auth/me
[app] /me -> mahasiswa@test.com

=== S3 hapus access token, lalu GET /me ===
[app] → GET /auth/me
[app] ← 401 /auth/me
[app] ↻ GET /auth/me kena 401, mencoba refresh lalu retry sekali
[app] ↻ refresh #1 dimulai
[app] ↻ refresh #1 sukses (access token baru disimpan di memori)
[app] → GET /auth/me
[app] ← 200 /auth/me
[app] /me -> mahasiswa@test.com
[app] refresh counter = 1

=== S4 hapus access token, GET /me 3x PARALEL ===
[app] → GET /auth/me
[app] → GET /auth/me
[app] → GET /auth/me
[app] ← 401 /auth/me
[app] ↻ GET /auth/me kena 401, mencoba refresh lalu retry sekali
[app] ↻ refresh #1 dimulai
[app] ← 401 /auth/me
[app] ↻ GET /auth/me kena 401, mencoba refresh lalu retry sekali
[app] ↻ refresh sedang berjalan, menunggu promise yang sama
[app] ← 401 /auth/me
[app] ↻ GET /auth/me kena 401, mencoba refresh lalu retry sekali
[app] ↻ refresh sedang berjalan, menunggu promise yang sama
[app] ↻ refresh #1 sukses (access token baru disimpan di memori)
[app] → GET /auth/me
[app] → GET /auth/me
[app] → GET /auth/me
[app] ← 200 /auth/me
[app] ← 200 /auth/me
[app] ← 200 /auth/me
[app] 3x /me -> mahasiswa@test.com, mahasiswa@test.com, mahasiswa@test.com
[app] refresh counter = 1

=== S5 refresh token ditolak server (401) -> session expired ===
[app] → GET /auth/me
[app] ← 401 /auth/me
[app] ↻ GET /auth/me kena 401, mencoba refresh lalu retry sekali
[app] ↻ refresh #2 dimulai
[app] ↻ refresh #2 gagal: Request failed with status code 401
[app] !! session expired (handler dipanggil)
[app] /me gagal seperti diharapkan: 401
[app] refresh counter total = 2

=== S6 mapLoginError ===
[app] 401 -> Email atau password salah
[app] 403+message -> Aplikasi mobile hanya untuk akun Mahasiswa.
[app] 403 tanpa message -> Akun ini tidak dapat masuk di aplikasi mobile.
[app] 429 -> Terlalu banyak percobaan. Coba lagi sebentar.
[app] tanpa response -> Tidak dapat terhubung ke server. Periksa koneksi Anda.
```

```text
$ node run-network.js   # refresh gagal karena jaringan (port tertutup)

=== S7 refresh gagal karena jaringan (server tidak bisa dihubungi) ===
[app] refresh gagal seperti diharapkan, code=ECONNREFUSED response=tidak ada
[app] refresh token masih di SecureStore: YA
[app] session expired dipanggil: TIDAK
```

Hasil yang terbukti dari harness:

| Skenario | Hasil |
|---|---|
| Login + `/me` | 200, user mahasiswa |
| Hapus access token → `/me` | 401 → 1 refresh → retry → 200, counter = 1 |
| Hapus access token → `/me` 3x paralel | 1 refresh saja, counter = 1 |
| Refresh token ditolak server (401) | `session expired` dipanggil (perilaku Sprint 9 tetap) |
| Refresh gagal karena jaringan | refresh token **tetap** di SecureStore, `session expired` **tidak** dipanggil |
| `mapLoginError` | 401/403 (dengan & tanpa message)/429/tanpa respons → pesan Indonesia sesuai |

## 6. Panduan uji di HP (Expo Go)

Panduan ini dipakai pemilik proyek untuk uji manual di HP fisik; hasilnya dicatat di §7.

Prasyarat: `mobile/.env` berisi `EXPO_PUBLIC_API_URL=http://<IP-LAN-laptop>:3001/api`, backend Docker aktif, HP & laptop satu Wi-Fi.

| # | Langkah | Hasil yang diharapkan |
|---|---|---|
| 1 | Buka aplikasi, isi `mahasiswa@test.com` / `password123`, tekan **Masuk** | Spinner di tombol, lalu **Beranda sementara** menampilkan nama + email akun |
| 2 | Keluar aplikasi (swipe dari recents) lalu buka lagi | Tetap login (bootstrap lewat refresh token SecureStore → `/auth/me`), tanpa melihat form login |
| 3 | Tekan **Keluar**, lalu tutup paksa dan buka lagi | Kembali ke layar login; tidak ada sesi tersisa |
| 4 | Isi email benar + password salah, tekan **Masuk** | Pesan `Email atau password salah`, tombol kembali aktif, tidak masuk |
| 5 | Isi `baak@test.com` / `password123`, tekan **Masuk** | Ditolak; pesan dari backend: `Aplikasi mobile hanya untuk akun Mahasiswa. Akun BAAK dan Kaprodi harus menggunakan web.` |
| 6 | Matikan Wi-Fi/data, lalu tekan **Masuk** | Pesan `Tidak dapat terhubung ke server. Periksa koneksi Anda.` (tanpa stack trace) |
| 7 | (Tambahan) buka aplikasi saat offline dengan sesi tersimpan, lalu nyalakan jaringan dan tekan **Coba lagi** | Layar "Sesi tidak dapat dimuat" + tombol Coba lagi; setelah jaringan aktif, bootstrap berhasil dan masuk tanpa login ulang (token tidak dihapus saat offline) |
| 8 | (Tambahan) buka rute `/dev` pada build development | Layar uji API tampil; tidak ada tautan ke sana dari layar login |

## 7. Uji di perangkat nyata (dilakukan oleh pengguna)

Uji dijalankan **oleh pemilik proyek** pada **HP fisik Android memakai Expo Go**, mengikuti panduan §6. Agent tidak memiliki akses ke perangkat (tidak ada emulator/adb di mesin build). Isi tabel adalah laporan hasil dari pengguna, disalin apa adanya; **tidak ada screenshot, rekaman layar, atau output log perangkat yang disimpan di repo**, dan tidak ada output buatan yang ditambahkan di sini.

| # | Skenario (sesuai §6) | Hasil dilaporkan |
|---|---|---|
| 1 | Login `mahasiswa@test.com` / `password123` | Sesuai harapan |
| 2 | Tutup paksa aplikasi, buka lagi | Sesuai harapan — tetap login tanpa melihat form login |
| 3 | **Keluar**, tutup paksa, buka lagi | Sesuai harapan — kembali ke layar login |
| 4 | Password salah | Sesuai harapan |
| 5 | Akun BAAK (`baak@test.com`) | Sesuai harapan — ditolak dengan pesan |
| 6 | Jaringan mati saat login | Sesuai harapan |
| 7 | Buka aplikasi saat offline → jaringan aktif → **Coba lagi** | Sesuai harapan — masuk tanpa login ulang |
| 8 | Rute `/dev` pada build development (Expo Go) | Sesuai harapan — layar uji tampil |

Kesimpulan pengguna: skenario 1–8 **semuanya sesuai harapan**.

## 8. Isu Terbuka

1. **Penghapusan device token saat logout ditunda ke Sprint 12** (endpoint `DELETE /api/device-tokens` belum dipanggil karena token push belum didaftarkan).
2. **Login lewat `/dev` tidak memperbarui `AuthContext`** — layar itu memakai `api/auth` langsung, jadi setelah login di `/dev` status aplikasi tetap `unauthenticated`. Disengaja (alat uji), dicatat agar tidak membingungkan saat QA.
3. **`/dev` tanpa guard auth** pada build development; di build rilis (`!__DEV__`) rute ini redirect ke `/`. Guard status auth menyeluruh baru di Task 10.2.
4. **Bootstrap AuthContext dan perilaku offline sudah diuji manual di HP** (skenario 2 dan 7 di §7, keduanya sesuai harapan), tetapi belum punya bukti otomatis/headless — komponen React tidak dijalankan di harness Node. Yang terbukti headless tetap hanya `refreshAccessToken`, `mapLoginError`, dan skenario `/me` (§5).
5. **Error server 5xx saat bootstrap** membuat token dipertahankan dan layar menampilkan pesan generik + Coba lagi. Belum ada uji khusus untuk 5xx (backend tidak menyediakan endpoint yang sengaja error).
6. **Skenario timeout (`ECONNABORTED`/`ETIMEDOUT`) belum diuji terpisah**; kode memakai jalur yang sama dengan "tidak ada respons" (`isNetworkError`), dan yang diuji harness adalah koneksi ditolak (`ECONNREFUSED`, tanpa respons).
7. **Navigasi tab & route guard belum ada** (Task 10.2): saat ini satu layar berpindah menurut status; tombol back Android belum diatur.
8. **Belum ada `mapApiError` umum** untuk semua layar; Task 10.1 hanya butuh pesan login (`mapLoginError`) — konsolidasi dijadwalkan di Task 10.4.
9. **`npm audit` masih melaporkan moderate vulnerabilities** dari dependency template Expo (isu lama, belum ditindak).

---

# Task 10.2 — Navigasi tab + route guard

Branch: `feature/android-mobile`. Tidak ada perubahan backend, Docker, frontend web, `AuthContext`, maupun `client.ts`.

## 10.2.1 Rencana yang disetujui

- Grup `(auth)` untuk layar login, grup `(tabs)` untuk 4 tab, `/dev` di luar keduanya.
- Guard memakai API resmi Expo Router versi terpasang (`expo-router 58.0.29`): `Stack.Protected` (`node_modules/expo-router/build/views/Protected.d.ts`, prop `guard`, `redirectTo`).
- Badge notifikasi tidak dibuat: backend hanya punya `/api/notifications/stream-token` dan `/api/notifications/stream` (SSE), tidak ada endpoint jumlah belum dibaca; web menghitung unread di klien.
- `src/app/index.tsx` dipindah dengan `git mv` ke `src/app/(auth)/login.tsx` (riwayat file terjaga), lalu isi Beranda dipindah ke `(tabs)/index.tsx`.

Perubahan dari rencana awal (atas permintaan reviewer): guard `/dev` diberi `redirectTo="/"` sehingga build rilis/deep link `/dev` diarahkan ke `/`, bukan layar not-found.

## 10.2.2 Struktur rute akhir

| URL | File | Keterangan |
|---|---|---|
| `/login` | `src/app/(auth)/login.tsx` | form login (dipindah apa adanya dari `index.tsx`) |
| `/` | `src/app/(tabs)/index.tsx` | Beranda: nama, email, role, tombol Keluar |
| `/pengajuan` | `src/app/(tabs)/pengajuan.tsx` | placeholder "Segera hadir" |
| `/notifikasi` | `src/app/(tabs)/notifikasi.tsx` | placeholder "Segera hadir" (tanpa badge) |
| `/profil` | `src/app/(tabs)/profil.tsx` | placeholder "Segera hadir" |
| `/dev` | `src/app/dev.tsx` | layar uji API, hanya dev (`redirectTo="/"` saat guard false) |

Dikonfirmasi dari tipe rute hasil generate (`.expo/types/router.d.ts`): `/`, `/login`, `/pengajuan`, `/notifikasi`, `/profil`, `/dev`.

File baru: `src/components/SessionStateViews.tsx` (loading + error/`Coba lagi`), `src/components/PlaceholderScreen.tsx`, `src/app/(auth)/_layout.tsx`, `src/app/(tabs)/_layout.tsx`, 4 layar tab. Dihapus: `src/app/index.tsx` (via `git mv`).

## 10.2.3 Mekanisme guard

`src/app/_layout.tsx` (hanya guard, tanpa logika bisnis):

```tsx
if (status === 'loading') return <SessionLoadingView />;
if (bootstrapError) return <SessionErrorView message={bootstrapError} onRetry={retryBootstrap} />;

<Stack screenOptions={{ headerShown: false }}>
  <Stack.Protected guard={status === 'unauthenticated'} redirectTo="/login">
    <Stack.Screen name="(auth)" />
  </Stack.Protected>
  <Stack.Protected guard={status === 'authenticated'} redirectTo="/">
    <Stack.Screen name="(tabs)" />
  </Stack.Protected>
  <Stack.Protected guard={__DEV__} redirectTo="/">
    <Stack.Screen name="dev" options={{ headerShown: true, title: 'Uji API (dev)' }} />
  </Stack.Protected>
</Stack>
```

Layar dengan guard `false` tidak terdaftar di navigator, sehingga deep link ke rute terproteksi dialihkan ke `redirectTo` (perilaku `GuardContext`/`useGuardRedirect` di expo-router 58).

## 10.2.4 Dependensi ikon

```text
$ cd mobile && npx expo install @expo/vector-icons
(terpasang @expo/vector-icons 15.1.1, masuk dependencies package.json)

$ cd mobile && npx expo install --check
env: load .env
env: export EXPO_PUBLIC_API_URL
Dependencies are up to date
exit=0
```

## 10.2.5 Pemeriksaan statis & bundling

```text
$ cd mobile && npx tsc --noEmit
npm notice run mobile@1.0.0 npx
npm notice run tsc --noEmit
exit=0

$ cd mobile && npx expo lint        # npx eslint .
npm notice run mobile@1.0.0 npx
npm notice run eslint .
exit=0
```

```text
$ cd mobile && npx expo export --platform android
env: load .env
env: export EXPO_PUBLIC_API_URL
Using src/app as the root directory for Expo Router.
React Compiler enabled
Starting Metro Bundler
Android Bundled 14883ms node_modules\expo-router\entry.js (1399 modules)
...
› android bundles (1):
_expo/static/js/android/entry-6d1f83f7a6701fa08b3276519accd21b.hbc (3.4MB)
› Files (1):
metadata.json (3.1KB)
Exported: dist
exit=0
```

Catatan: tipe rute (typedRoutes) dihasilkan ke `.expo/types/` (gitignored) saat `expo start`/`expo export`. Pada clone baru, `npx tsc --noEmit` bisa gagal sampai perintah itu dijalankan sekali (lihat Isu Terbuka).

## 10.2.6 Risiko early-return pada root layout (belum dibuktikan)

Root layout melakukan **early return** (`SessionLoadingView` / `SessionErrorView`) **sebelum** `<Stack>` dirender. Ini berarti selama status `loading` (bootstrap) atau saat `bootstrapError`, tidak ada navigator Expo Router yang ter-mount.

Yang **belum terbukti**: apakah URL deep link yang memicu aplikasi (mis. `veridoc://pengajuan` saat logout atau `veridoc://dev`) tetap diingat router setelah `<Stack>` muncul, atau justru hilang dan jatuh ke rute default. Dokumentasi resmi menyarankan layout root selalu merender navigator; karena itu ini dicatat sebagai **risiko**, bukan klaim aman, dan harus dibuktikan lewat uji HP (skenario deep link di §10.2.7). Bila terbukti bermasalah, perbaikannya: selalu render `<Stack>` dan tampilkan splash/overlay di atasnya.

## 10.2.7 Panduan uji di HP (Expo Go) — BELUM dijalankan

Panduan untuk pemilik proyek; hasil akan ditambahkan setelah dijalankan. Tidak ada hasil HP yang diklaim di dokumen ini.

Prasyarat sama seperti Task 10.1: `mobile/.env` berisi IP LAN, backend Docker aktif, HP & laptop satu Wi-Fi.

| # | Langkah | Hasil yang diharapkan |
|---|---|---|
| 1 | Logout (kalau sedang login), tutup paksa, buka aplikasi | Langsung layar **Masuk VeriDoc**; tab bar tidak terlihat |
| 2 | Setelah login, amati perpindahan layar | Langsung masuk **Beranda** dengan 4 tab (Beranda, Pengajuan, Notifikasi, Profil); tidak ada kedipan layar login |
| 3 | Buka keempat tab | Tiap tab menampilkan judulnya; Pengajuan/Notifikasi/Profil berisi "Segera hadir" |
| 4 | Di tab Beranda, tekan back Android | Aplikasi tertutup (bukan kembali ke login) |
| 5 | Tekan **Keluar** di Beranda | Kembali ke layar Masuk; tab bar hilang |
| 6 | Setelah Keluar, tekan back Android beberapa kali | Tidak bisa kembali ke tab mana pun; aplikasi tertutup |
| 7 | Deep link saat logout: `adb shell am start -a android.intent.action.VIEW -d "veridoc://pengajuan"` (atau buka `veridoc://pengajuan` dari aplikasi lain) | Diarahkan ke `/login`, bukan layar not-found dan bukan tab Pengajuan |
| 8 | Deep link saat login: `veridoc://profil` | Membuka tab Profil |
| 9 | Buka `veridoc://dev` di Expo Go | Layar uji API tampil (build development) |
| 10 | Tutup paksa saat login lalu buka lagi | Langsung ke Beranda (bootstrap), tanpa kedip layar login |

## 10.2.8 Isu Terbuka (Task 10.2)

1. **Badge notifikasi belum dibuat dan tidak ada endpoint pendukung.** Backend hanya menyediakan SSE (`/api/notifications/stream-token`, `/api/notifications/stream`); tidak ada `GET` jumlah notifikasi belum dibaca. Web menghitung `unreadCount` di klien (`NotificationContext` + data `/applications`). Untuk mobile, keputusan (hitung di klien vs tambah endpoint) ditunda ke sprint notifikasi.
2. **Risiko early-return root layout (§10.2.6): tidak terbukti bermasalah pada uji (g) via `exp://`.** Saat logout, deep link `exp://…/--/pengajuan` mendarat di layar Masuk; saat login, `exp://…/--/profil` mendarat di tab Profil (§10.2.10). Jadi pada skema `exp://` deep link tidak hilang saat root layout melewati fase `loading`. **Belum diuji:** deep link dengan skema `veridoc://` pada build standalone/APK — menunggu Sprint 13. Bug loop `redirectTo` sudah diperbaiki (§10.2.9) dan terverifikasi hilang di HP (skenario c/e).
3. **`npx tsc --noEmit` pada clone baru** membutuhkan `.expo/types` hasil generate (`npx expo start`/`npx expo export`) karena `typedRoutes` aktif dan `redirectTo` memakai literal rute.
4. **`/dev` tetap tanpa guard auth di build development** (hanya `__DEV__`); build rilis dialihkan ke `/`.
5. **Isi tab masih placeholder**; Beranda memakai data dari `AuthContext` (belum memanggil API lain). Konten asli di sprint berikutnya.
6. **Tab state tidak dipersist** (kembali ke Beranda setelah aplikasi dibuka ulang) — perilaku default, belum ada kebutuhan.
7. **Tombol back pada deep link** belum diuji; perilaku stack setelah deep link bisa berbeda dari navigasi normal (bagian dari risiko no. 2).
8. **`npm audit`** masih melaporkan moderate vulnerabilities dari dependency template Expo (isu lama).

---

## 10.2.9 Bug uji HP: loop `redirectTo` (diperbaiki, belum diverifikasi di HP)

Gejala yang dilaporkan (uji HP oleh pemilik proyek): setelah login lalu aplikasi ditutup paksa dan dibuka lagi, layar putih dengan error `Maximum update depth exceeded. This can happen when a component calls setState inside useEffect, but useEffect either doesn't have a dependency array, or one of the dependencies changes on every render.` LogBox menunjuk `<Stack>` di `src/app/_layout.tsx` (`Stack.Protected`). Sesi masih tersimpan, jadi error berulang setiap aplikasi dibuka.

### Penyebab (dari kode expo-router 58.0.29 terpasang)

1. `Stack.Protected` **tidak** mengeluarkan layar dari navigator. Layar yang guard-nya `false` tetap terdaftar dan merender `<Redirect href={redirectTo}>`:

   `node_modules/expo-router/build/useScreens.js:296-338`
   ```js
   const redirectHref = useGuardRedirect(value.route);
   const isGuarded = redirectHref !== undefined;
   ...
   if (isGuarded) {
     // A `null` href means guarded with no destination to redirect to (every
     // candidate is also guarded): render nothing but keep the screen registered
     // so the navigator and its state stay mounted.
     return <Route node={value} params={route?.params}
       children={redirectHref != null ? <Redirect href={redirectHref} /> : <AllRoutesProtectedWarning />} />;
   }
   ```

2. `redirectTo` dipakai apa adanya, tanpa pengecekan apakah tujuannya sendiri guarded:

   `node_modules/expo-router/build/layouts/GuardContext.js:138-143`
   ```js
   function resolveGuardRedirects(guardedRedirects, fallbackHref) {
     return new Map(Array.from(guardedRedirects, ([name, redirectTo]) => [
       name,
       redirectTo ?? fallbackHref ?? null,
     ]));
   }
   ```

   `node_modules/expo-router/build/layouts/withLayoutContext.js:71-75`
   ```js
   const guardFails = !child.props.guard;
   const excludeChildren = exclude || guardFails;
   const childRedirectTo = guardFails ? child.props.redirectTo : redirectTo;
   ```

3. `<Redirect>` menavigasi di `useFocusEffect`, sehingga target yang masih guarded akan merender `<Redirect>` lagi → `replace` lagi → loop render/state:

   `node_modules/expo-router/build/link/Redirect.js:22-35`
   ```js
   function Redirect({ href, relativeToDirectory, withAnchor }) {
     const router = useRouter();
     const isPreview = useIsPreview();
     useFocusEffect(() => {
       if (!isPreview) {
         try { router.replace(href, { relativeToDirectory, withAnchor }); } catch (error) { console.error(error); }
       }
     });
     return null;
   }
   ```

4. **Bug di kode kita:** kedua `redirectTo` menunjuk ke rute di dalam grup yang justru sedang diblokir, dan arahnya terbalik. `redirectTo` dipakai ketika guard **false**:

   `src/app/_layout.tsx` sebelum perbaikan:
   ```tsx
   <Stack.Protected guard={status === 'unauthenticated'} redirectTo="/login">   {/* layar (auth) */}
   <Stack.Protected guard={status === 'authenticated'}   redirectTo="/">        {/* layar (tabs) */}
   ```

   - `(auth)` guard `false` saat **authenticated** → `<Redirect href="/login">`, padahal `/login` ada di dalam grup `(auth)` yang sedang guarded → loop.
   - `(tabs)` guard `false` saat **unauthenticated** → `<Redirect href="/">`, padahal `/` ada di dalam grup `(tabs)` yang sedang guarded → loop.

   Saat buka ulang dengan sesi tersimpan, root navigator di-mount ulang dan layar guarded ikut dirender/difokuskan (anchor navigator default = layar pertama yang dideklarasikan, yaitu `(auth)`; `getValidInitialRoute` → `getLayoutAnchor`, `routeNode.js:55-58`), sehingga `(auth)` → `/login` → `(auth)` berulang.

5. Sumber loop lain **diperiksa, tidak ditemukan**: `bootstrap`/`login`/`logout`/`resetToGuest` memakai `useCallback` dengan dependensi stabil; effect bootstrap memakai `setTimeout` + cleanup dengan dependensi `[bootstrap]`; effect `setSessionExpiredHandler` dependensi `[]`; `useMemo` value AuthContext dependensinya state stabil. Tidak ada effect tanpa dependency yang memanggil setState berulang.

### Perbaikan (minimal, hanya `src/app/_layout.tsx`, 2 baris)

```diff
-      <Stack.Protected guard={status === 'unauthenticated'} redirectTo="/login">
+      <Stack.Protected guard={status === 'unauthenticated'} redirectTo="/">
         <Stack.Screen name="(auth)" />
       </Stack.Protected>

-      <Stack.Protected guard={status === 'authenticated'} redirectTo="/">
+      <Stack.Protected guard={status === 'authenticated'} redirectTo="/login">
         <Stack.Screen name="(tabs)" />
       </Stack.Protected>
```

Setiap guard kini mengarah **keluar** dari grupnya, ke grup yang sedang aktif pada state itu: authenticated → `(auth)` blokir → `/` (di `(tabs)`); unauthenticated → `(tabs)` blokir → `/login` (di `(auth)`). `dev` tetap `guard={__DEV__} redirectTo="/"`; di rilis rantainya `dev → /` (jika perlu, lanjut `/login`) dan berhenti, bukan loop.

Aturan ini juga dicatat di `mobile/README.md` bagian struktur rute.

### Pemeriksaan statis & bundling setelah perbaikan

```text
$ cd mobile && npx tsc --noEmit
npm notice run mobile@1.0.0 npx
npm notice run tsc --noEmit
exit=0

$ cd mobile && npx expo lint        # npx eslint .
npm notice run mobile@1.0.0 npx
npm notice run eslint .
exit=0
```

```text
$ cd mobile && npx expo export --platform android
env: load .env
env: export EXPO_PUBLIC_API_URL
Using src/app as the root directory for Expo Router.
React Compiler enabled
Starting Metro Bundler
...
_expo/static/js/android/entry-3157daec288411be60a02b68d0df3c82.hbc (3.4MB)
› Files (1):
metadata.json (3.1KB)
Exported: dist
exit=0
```

### Skenario uji HP penutup bug

Tabel ini semula disusun sebagai rencana. Hasil pelaksanaannya oleh pemilik proyek ada di §10.2.10; status di bawah sudah diperbarui sesuai laporan tersebut (bukan output yang direkam agent).

| # | Langkah | Hasil yang diharapkan | Status |
|---|---|---|---|
| a | Buka aplikasi dalam keadaan **logout** | Layar Masuk VeriDoc, tanpa error, tab bar tidak ada | lulus (laporan pengguna) |
| b | Login dengan akun mahasiswa | Masuk ke Beranda + 4 tab, tanpa layar putih | lulus (laporan pengguna) |
| c | **Tutup paksa lalu buka aplikasi** (kasus bug) | Bootstrap sukses → langsung Beranda, **tanpa** `Maximum update depth exceeded`, tanpa kedip layar login | lulus (laporan pengguna) — bug loop tidak muncul lagi |
| d | Tekan **Keluar** | Kembali ke layar Masuk, tab bar hilang | lulus (laporan pengguna) |
| e | **Tutup paksa lalu buka aplikasi** setelah logout | Layar Masuk, tanpa error, tidak ada sesi tersisa | lulus (laporan pengguna) |
| f | Login lagi, lalu tekan **back Android** di Beranda | Aplikasi tertutup (tidak kembali ke login, tidak error) | lulus (laporan pengguna) |
| g | Deep link saat logout lalu saat login | Logout → diarahkan ke `/login` (bukan not-found, bukan tab); login → tab Profil. Sekaligus membuktikan risiko early-return root layout (§10.2.6) | **diuji dengan `exp://…/--/…`** (skema `veridoc://` butuh build standalone): g1 → layar Masuk, g2 → tab Profil. Lulus (laporan pengguna); uji `veridoc://` di perangkat menunggu APK (Sprint 13) |

Catatan: (c) dan (e) adalah skenario yang paling langsung menutup bug loop; (g) menutup risiko early-return yang masih terbuka.

---

## 10.2.10 Uji di perangkat nyata (dilakukan oleh pengguna)

Uji dilakukan **oleh pemilik proyek** di **HP fisik Android memakai Expo Go**, setelah perbaikan `redirectTo` pada `7ab05ba`. Agent tidak punya akses perangkat; isi bagian ini adalah **laporan pengguna**, bukan output mentah. Tidak ada screenshot, rekaman layar, atau log perangkat yang disimpan di repo, dan tidak ada output buatan yang ditambahkan.

### Skenario a–f (tanpa deep link)

Hasil: **semuanya sesuai harapan**, dan **tidak ada error `Maximum update depth exceeded`**. Bug loop dari §10.2.9 tidak muncul lagi, termasuk pada kasus (c) tutup paksa lalu buka aplikasi dengan sesi tersimpan dan (e) tutup paksa setelah logout.

### Skenario g (deep link)

Catatan pengujian: skema `veridoc://` hanya bekerja pada build standalone/APK, **bukan di Expo Go**. Karena itu pengguna menguji lewat URL `exp://…/--/<rute>` milik Expo Go.

| Skenario | Perintah/URL | Hasil dilaporkan |
|---|---|---|
| g1 — deep link saat logout | `exp://…/--/pengajuan` | Mendarat di **layar Masuk** (bukan tab Pengajuan, bukan not-found) |
| g2 — deep link saat login | `exp://…/--/profil` | Mendarat di **tab Profil** (bukan Beranda) |

Karena g2 mendarat di tab Profil (bukan Beranda), tidak ada perbaikan tambahan yang dikerjakan untuk kasus ini.

### Yang masih menunggu

Uji deep link dengan skema **`veridoc://`** langsung di perangkat (mis. `adb shell am start -a android.intent.action.VIEW -d "veridoc://pengajuan"`) baru bisa dilakukan pada build standalone/APK — **menunggu Sprint 13**. Sampai itu dijalankan, perilaku deep link pada APK belum terbukti.

---

# Task 10.3 — Layar profil mahasiswa

Branch: `feature/android-mobile`. Tidak ada perubahan backend, Docker, frontend web, maupun `client.ts`. Tidak ada dependency baru (`expo-constants` sudah terpasang: `~58.0.14`, installed `58.0.14`).

## 10.3.1 Temuan Langkah 1

**Field `GET /api/auth/me`** — `backend/src/controllers/authController.js`:
```js
const user = await prisma.user.findUnique({ where: { id: req.user.id } });
return success(res, { user: sanitizeUser(user) });   // sanitizeUser membuang `password`
```
`model User` (`backend/prisma/schema.prisma`): `id, email, name, password, role, token_version, created_at, updated_at`. **Tidak ada `nim` dan `program_studi`.**

SELECT read-only akun uji (PG15 Docker, tanpa mengubah data) sebagai pembanding tampilan:

```text
$ docker exec sivaliddoc-db psql -U postgres -d sivaliddoc -c "SELECT name, email, role FROM users WHERE role = 'mahasiswa' ORDER BY email;"
        name        |        email        |   role    
--------------------+---------------------+-----------
 Mahasiswa Dua Test | mahasiswa2@test.com | mahasiswa
 Mahasiswa Test     | mahasiswa@test.com  | mahasiswa
(2 rows)
```

**NIM / program studi tidak tersedia sebagai data profil.** Hasil penelusuran:
- Tidak ada route profil mahasiswa di `backend/src/routes/`. `grep nim|program_studi` di `backend/src` hanya menemukan `services/signingService.js` (template PDF) dan `validators/applicationValidator.js`.
- NIM/prodi hanya ada di `documents.data_fields` (JSON per pengajuan) yang diisi mahasiswa di form (`frontend/src/pages/CreateApplication.jsx`) dan ditampilkan per dokumen (`ApplicationList.jsx`, `DashboardBAAK.jsx`). Nilainya bisa berbeda antar pengajuan → bukan sumber data profil.
- Web tidak punya halaman profil; `DashboardMahasiswa.jsx` tidak membaca NIM/prodi dari user.

**Versi aplikasi:** `expo-constants` terpasang sejak template; `app.json` → `expo.version = "1.0.0"`.

## 10.3.2 Keputusan & perubahan

- Profil menampilkan **hanya** field yang benar-benar ada: Nama (`user.name`), Email (`user.email`), Role (dipetakan `mahasiswa` → "Mahasiswa"). Nilai kosong tampil `-`. Tidak menampilkan `id`, `token_version`, `created_at`, `updated_at`.
- **NIM & program studi tidak ditampilkan** (tidak ada sumber di model `User`/`/auth/me`). Dicatat di Isu Terbuka sebagai keputusan yang menunggu, termasuk opsi menambah kolom/endpoint profil di backend.
- Tombol **Keluar dipindah dari Beranda ke Profil**, dengan dialog `Alert.alert('Keluar dari akun?', 'Anda akan keluar dari sesi ini.', [Batal, Keluar])`. Beranda kini hanya sapaan `Halo, <nama>` + email.
- Versi aplikasi di bagian bawah dari `Constants.expoConfig?.version`.
- Pull-to-refresh memakai `refreshUser()` baru di `AuthContext` (diff terpisah di §10.3.3).

| File | Aksi |
|---|---|
| `mobile/src/app/(tabs)/profil.tsx` | ditulis ulang: data user, error refresh, dialog Keluar, versi, `RefreshControl` |
| `mobile/src/app/(tabs)/index.tsx` | tombol/state logout dihapus; jadi sapaan nama + email |
| `mobile/src/auth/AuthContext.tsx` | + `refreshUser()` dan tipenya (diff §10.3.3) |
| `mobile/README.md` | rute Profil, sumber data, pull-to-refresh |

**Perilaku yang dijaga**
1. `refreshUser()` **tidak** mengubah `status` (tetap `authenticated`), hanya `setUser` — root layout early-return pada `loading` tidak terpicu.
2. Guard unmount: `mountedRef` di provider; `setUser`/`resetToGuest` hanya dipanggil bila masih mounted.
3. Bila `me()` sukses tetapi `role !== 'mahasiswa'`: `clearTokens()` + `resetToGuest()` (sama seperti bootstrap), lalu melempar `MOBILE_ROLE_ERROR_MESSAGE`.
4. Pull-to-refresh ganda dicegah `refreshInFlightRef` (pemicu kedua diabaikan); pesan error dihapus saat refresh berikutnya berhasil.
5. Double tap Keluar dicegah `logoutInFlightRef` + tombol `disabled` + spinner; dialog hanya memanggil logout sekali.
6. Refresh gagal karena jaringan → pesan `Tidak dapat terhubung ke server. Periksa koneksi Anda.`, sesi tidak dihapus. Ditolak server (401 setelah refresh gagal) → `sessionExpiredHandler` AuthContext yang menangani, Profil tidak menambah pesan. Error lain → pesan generik.

## 10.3.3 Diff `mobile/src/auth/AuthContext.tsx` (terpisah)

Hanya penambahan `refreshUser` + tipenya + `mountedRef` pendukung; alur bootstrap/login/logout tidak berubah.

```diff
diff --git a/mobile/src/auth/AuthContext.tsx b/mobile/src/auth/AuthContext.tsx
index cc7db8a..03e2ad7 100644
--- a/mobile/src/auth/AuthContext.tsx
+++ b/mobile/src/auth/AuthContext.tsx
@@ -1,4 +1,4 @@
-import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
+import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
 
 import { refreshAccessToken, setSessionExpiredHandler } from '@/api/client';
 import { login as apiLogin, logout as apiLogout, me, type User } from '@/api/auth';
@@ -21,6 +21,8 @@ export type AuthContextValue = {
   login: (email: string, password: string) => Promise<void>;
   logout: () => Promise<void>;
   retryBootstrap: () => void;
+  /** Muat ulang data user tanpa mengubah status auth (dipakai pull-to-refresh). */
+  refreshUser: () => Promise<void>;
 };
 
 const AuthContext = createContext<AuthContextValue | null>(null);
@@ -29,6 +31,7 @@ export function AuthProvider({ children }: { children: React.ReactNode }) {
   const [status, setStatus] = useState<AuthStatus>('loading');
   const [user, setUser] = useState<User | null>(null);
   const [bootstrapError, setBootstrapError] = useState<string | null>(null);
+  const mountedRef = useRef(true);
 
   const resetToGuest = useCallback(() => {
     setUser(null);
@@ -88,6 +91,13 @@ export function AuthProvider({ children }: { children: React.ReactNode }) {
     }
   }, [resetToGuest]);
 
+  useEffect(() => {
+    mountedRef.current = true;
+    return () => {
+      mountedRef.current = false;
+    };
+  }, []);
+
   useEffect(() => {
     // Ditunda satu tick: bootstrap melakukan setState, dan effect tidak boleh
     // memicu setState secara sinkron.
@@ -130,6 +140,24 @@ export function AuthProvider({ children }: { children: React.ReactNode }) {
     resetToGuest();
   }, [resetToGuest]);
 
+  /**
+   * Pull-to-refresh profil: hanya memperbarui `user`, TIDAK menyentuh `status`
+   * (status "loading" akan melepas navigator karena root layout early-return).
+   */
+  const refreshUser = useCallback(async () => {
+    const currentUser = await me();
+
+    if (!mountedRef.current) return;
+
+    if (currentUser.role !== 'mahasiswa') {
+      await clearTokens();
+      if (mountedRef.current) resetToGuest();
+      throw new Error(MOBILE_ROLE_ERROR_MESSAGE);
+    }
+
+    setUser(currentUser);
+  }, [resetToGuest]);
+
   const value = useMemo<AuthContextValue>(
     () => ({
       status,
@@ -140,8 +168,9 @@ export function AuthProvider({ children }: { children: React.ReactNode }) {
       retryBootstrap: () => {
         void bootstrap();
       },
+      refreshUser,
     }),
-    [status, user, bootstrapError, login, logout, bootstrap],
+    [status, user, bootstrapError, login, logout, bootstrap, refreshUser],
   );
 
   return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
```

## 10.3.4 Pemeriksaan statis & bundling

```text
$ cd mobile && npx tsc --noEmit
npm notice run mobile@1.0.0 npx
npm notice run tsc --noEmit
exit=0

$ cd mobile && npx expo lint        # npx eslint .
npm notice run mobile@1.0.0 npx
npm notice run eslint .
exit=0
```

```text
$ cd mobile && npx expo export --platform android
env: load .env
env: export EXPO_PUBLIC_API_URL
Using src/app as the root directory for Expo Router.
React Compiler enabled
Starting Metro Bundler
...
_expo/static/js/android/entry-e7fc247d3ba4fb08d1f888ff526898ba.hbc (3.4MB)
› Files (1):
metadata.json (3.1KB)
Exported: dist
exit=0
```

## 10.3.5 Panduan uji HP (Expo Go)

Panduan ini dipakai pemilik proyek untuk uji manual di HP fisik; hasilnya dicatat di §10.3.7.

Pembanding data (dari SELECT di §10.3.1): akun `mahasiswa@test.com` → Nama `Mahasiswa Test`, Email `mahasiswa@test.com`, Role tampil `Mahasiswa`. Akun `mahasiswa2@test.com` → Nama `Mahasiswa Dua Test`.

| # | Langkah | Hasil yang diharapkan |
|---|---|---|
| 1 | Login, buka tab **Profil** | Nama, Email, Role ("Mahasiswa") sama dengan data DB di §10.3.1; tidak ada id/token_version |
| 2 | Amati bagian bawah | `VeriDoc Mahasiswa v1.0.0` |
| 3 | (Bila ada akun dengan nama kosong) | Nilai tampil `-`, bukan `null`/`undefined` (kode memakai fallback `-`) |
| 4 | Ketuk **Keluar** lalu pilih **Batal** | Dialog "Keluar dari akun?" muncul; setelah Batal tetap di Profil dan masih login |
| 5 | Ketuk **Keluar** lalu pilih **Keluar** | Kembali ke layar Masuk; tab bar hilang; buka paksa → tetap di Masuk |
| 6 | Tarik ke bawah pada Profil (jaringan normal) | Indikator refresh muncul, data user dimuat ulang, tidak ada pesan error |
| 7 | Matikan jaringan, tarik ke bawah | Muncul `Tidak dapat terhubung ke server. Periksa koneksi Anda.`; tetap login (tab masih bisa dibuka); nyalakan jaringan lalu tarik lagi → pesan error hilang |
| 8 | Tarik ke bawah 2x cepat | Hanya satu request `GET /auth/me` (pemicu kedua diabaikan) |
## 10.3.6 Isu Terbuka (Task 10.3)

1. **NIM & program studi belum ada di profil — status: menunggu keputusan; saran: tidak ditampilkan sampai diminta, opsi berikutnya endpoint turunan dari pengajuan terakhir.** Tidak ada kolom `nim`/`program_studi` pada `model User` maupun field di `GET /auth/me`; data NIM/prodi hanya ada di `documents.data_fields` per pengajuan. Task ini **tidak** mengubah backend.
2. **Label role** dipetakan di klien (`mahasiswa` → "Mahasiswa"); role lain menampilkan `-`. Aplikasi mobile memang hanya untuk mahasiswa (backend menolak 403).
3. **Pesan error refresh hanya muncul di layar Profil** (belum ada komponen `ErrorView`/`OfflineBanner` umum — dijadwalkan Task 10.4).
4. **Pull-to-refresh tidak memuat data lain** (hanya `GET /auth/me`), karena belum ada data profil tambahan.
5. **Versi aplikasi** diambil dari `Constants.expoConfig.version`; `versionCode`/build number belum ditampilkan.
6. **Uji HP lulus** (dialog Batal, refresh offline, double-refresh; lihat §10.3.7).
7. **`npm audit`** moderate vulnerabilities dari dependency template Expo (isu lama).

## 10.3.7 Uji di perangkat nyata (dilakukan oleh pengguna)

Uji dilakukan **oleh pemilik proyek** di **HP fisik Android memakai Expo Go**, mengikuti panduan §10.3.5, setelah commit `8f4b49d`. Agent tidak punya akses perangkat; isi bagian ini adalah **laporan pengguna**, bukan output mentah. Tidak ada screenshot, rekaman layar, atau log perangkat yang disimpan di repo, dan tidak ada output buatan yang ditambahkan.

Hasil: **langkah 1–8 semuanya sesuai harapan**, yaitu:

| # | Skenario (sesuai §10.3.5) | Hasil dilaporkan |
|---|---|---|
| 1 | Data profil vs DB | Sesuai (Nama/Email/Role tampil seperti data akun uji; tidak ada id/token_version) |
| 2 | Versi aplikasi | Tampil |
| 3 | Nilai kosong → `-` | Sesuai (fallback `-`) |
| 4 | Keluar → Batal | Dialog muncul; Batal tidak logout, tetap di Profil |
| 5 | Keluar → Keluar | Benar-benar logout, kembali ke layar Masuk |
| 6 | Pull-to-refresh (jaringan normal) | Normal, data dimuat ulang |
| 7 | Pull-to-refresh offline | Pesan tampil dan tetap login |
| 8 | Tarik dua kali cepat | Hanya satu request |

---

# Task 10.4 — Komponen state umum (loading, error, kosong, offline)

Branch: `feature/android-mobile`. Tidak ada perubahan backend, Docker, frontend web, `AuthContext`, `client.ts`, maupun route guard.

## 10.4.1 Rencana yang disetujui (dengan koreksi reviewer)

- Tema terpusat `src/constants/theme.ts` (warna, spasi, radius, tipografi) — nilai diambil dari tampilan yang sudah ada agar tidak ada perubahan visual yang tidak perlu; tanpa dark mode.
- Komponen baru: `LoadingView`, `ErrorView` (pesan + "Coba lagi"), `EmptyView` (ikon Ionicons + pesan), `OfflineBanner`.
- `SessionLoadingView`/`SessionErrorView` menjadi **pembungkus tipis** di atas `LoadingView`/`ErrorView` (satu implementasi, tanpa duplikasi); perilaku bootstrap tidak berubah.
- **OfflineBanner** hanya di grup `(tabs)`; deteksi memakai `NetInfo` dengan properti **`isConnected` saja** (bukan `isInternetReachable`, karena di Wi-Fi tanpa internet — backend di LAN — hasilnya bisa salah). Teks banner: **"Tidak ada koneksi. Beberapa fitur tidak dapat digunakan."** (koreksi reviewer).
- `mapApiError(error): string` di `src/utils/apiError.ts`; `mapLoginError` tetap dipertahankan untuk login.
- Penggantian warna/spasi hardcode hanya di file yang disentuh task ini: Profil, `(tabs)/_layout.tsx`, `dev.tsx`, `SessionStateViews.tsx`.
- Bagian **"Komponen state"** di layar `/dev`: contoh LoadingView, ErrorView (hitung tekan "Coba lagi"), EmptyView, dan pratinjau OfflineBanner.
- Dependensi: `@react-native-community/netinfo` via `npx expo install`; `npx expo install --check` → `Dependencies are up to date` (exit 0).

## 10.4.2 File yang dibuat / diubah

| File | Aksi |
|---|---|
| `mobile/src/constants/theme.ts` | baru: `colors`, `spacing`, `radius`, `typography` |
| `mobile/src/components/LoadingView.tsx` | baru |
| `mobile/src/components/ErrorView.tsx` | baru |
| `mobile/src/components/EmptyView.tsx` | baru |
| `mobile/src/components/OfflineBanner.tsx` | baru (NetInfo `isConnected` + `useSafeAreaInsets`) |
| `mobile/src/components/SessionStateViews.tsx` | diubah menjadi pembungkus tipis komponen baru |
| `mobile/src/utils/apiError.ts` | + `mapApiError` + konstanta pesan (401/403/404/400-422/5xx) |
| `mobile/src/app/(tabs)/_layout.tsx` | + `<OfflineBanner />` di atas `<Tabs>`; warna via tema |
| `mobile/src/app/(tabs)/profil.tsx` | pesan error pull-to-refresh memakai `mapApiError`; warna/spasi via tema |
| `mobile/src/app/dev.tsx` | + bagian "Komponen state" (contoh 4 komponen + pratinjau banner) |
| `mobile/package.json` (+lock) | + `@react-native-community/netinfo` |
| `mobile/README.md` | bagian "Komponen state & tema" |

Tidak diubah: `AuthContext.tsx`, `client.ts`, `_layout.tsx` root (guard), backend, Docker, web.

## 10.4.3 Penempatan OfflineBanner

`OfflineBanner` dirender di `src/app/(tabs)/_layout.tsx` **sebelum** `<Tabs>` di dalam fragment:

```tsx
<>
  <OfflineBanner />
  <Tabs ...>...</Tabs>
</>
```

Karena itu banner berada **di atas seluruh area tab** (bukan menutupi konten tab). Safe area atas ditangani di dalam komponen dengan `useSafeAreaInsets()` — `paddingTop: insets.top + spacing.sm` — sehingga teks tidak tertimpa status bar. Banner hanya tampil saat `isConnected === false`; nilai `null` (hasil awal NetInfo) tidak menampilkan banner. Login tidak memakai banner karena tidak berada di grup `(tabs)`.

## 10.4.4 `mapApiError`

Aturan: tanpa respons (jaringan mati/timeout: `ECONNABORTED`, `ETIMEDOUT`, `ERR_NETWORK`) → pesan koneksi; 401 → sesi berakhir; 403 → pesan server bila string ≤120 karakter, selain itu "Anda tidak memiliki izin untuk aksi ini."; 404 → "Data tidak ditemukan."; 400/422 → pesan server bila layak, selain itu "Data yang dikirim tidak valid."; ≥500 → "Server sedang bermasalah. Coba lagi nanti."; sisanya → pesan generik. Tidak ada stack trace atau pesan mentah axios yang lolos.

**Uji headless (harness Node, `run-mapapierror.js` di luar repo; modul TS dikompilasi apa adanya):**

```text
$ node run-mapapierror.js
[mapApiError] tanpa respons (jaringan mati) -> "Tidak dapat terhubung ke server. Periksa koneksi Anda."
[mapApiError] ECONNABORTED (timeout) -> "Tidak dapat terhubung ke server. Periksa koneksi Anda."
[mapApiError] ETIMEDOUT -> "Tidak dapat terhubung ke server. Periksa koneksi Anda."
[mapApiError] 401 -> "Sesi Anda telah berakhir. Silakan masuk kembali."
[mapApiError] 403 dengan message -> "Aplikasi mobile hanya untuk akun Mahasiswa."
[mapApiError] 403 tanpa message -> "Anda tidak memiliki izin untuk aksi ini."
[mapApiError] 404 -> "Data tidak ditemukan."
[mapApiError] 422 dengan message server -> "Jenis surat wajib diisi"
[mapApiError] 400 tanpa message -> "Data yang dikirim tidak valid."
[mapApiError] 500 -> "Server sedang bermasalah. Coba lagi nanti."
[mapApiError] 503 dengan message panjang (>120 karakter) -> "Server sedang bermasalah. Coba lagi nanti."
[mapApiError] error biasa (bukan axios) -> "Terjadi kesalahan. Silakan coba lagi."
[mapApiError] null -> "Terjadi kesalahan. Silakan coba lagi."
[mapLoginError] tetap dipertahankan: 401 -> "Email atau password salah"
EXIT=0
```

`mapLoginError` tetap dipertahankan untuk layar login (perilaku yang sudah teruji di Task 10.1) — terlihat pada baris terakhir output.

## 10.4.5 Pemeriksaan statis & bundling

```text
$ cd mobile && npx tsc --noEmit
npm notice run mobile@1.0.0 npx
npm notice run tsc --noEmit
exit=0

$ cd mobile && npx expo lint        # npx eslint .
npm notice run mobile@1.0.0 npx
npm notice run eslint .
exit=0
```

```text
$ cd mobile && npx expo export --platform android
env: load .env
env: export EXPO_PUBLIC_API_URL
Using src/app as the root directory for Expo Router.
React Compiler enabled
Starting Metro Bundler
...
_expo/static/js/android/entry-28c0d0d7c66694f5525a587d4988ccbc.hbc (3.4MB)
› Files (1):
metadata.json (3.1KB)
Exported: dist
exit=0
```

## 10.4.6 Panduan uji HP (Expo Go)

Panduan untuk pemilik proyek; hasil pelaksanaannya dicatat di §10.4.9–10.4.10.

| # | Langkah | Hasil yang diharapkan |
|---|---|---|
| 1 | Login, aktifkan **mode pesawat** di tab mana pun | Banner kuning "Tidak ada koneksi. Beberapa fitur tidak dapat digunakan." muncul di atas tab; teks tidak tertimpa status bar |
| 2 | Matikan mode pesawat | Banner hilang otomatis dalam beberapa detik |
| 3 | Buka `/dev` → "Komponen state" → **Lihat Loading** | Spinner + teks "Contoh memuat data…" |
| 4 | `/dev` → **Lihat Error (hitung coba lagi)** lalu tekan tombol "Coba lagi" beberapa kali | Pesan error + tombol; hitungan "Tombol Coba lagi ditekan: Nx" bertambah sesuai tekanan |
| 5 | `/dev` → **Lihat Empty** | Ikon kotak + "Belum ada data" |
| 6 | `/dev` → **Nyalakan simulasi offline (banner)** | Pratinjau banner tampil di layar /dev (override lokal; banner sungguhan tetap tergantung NetInfo di grup tabs) |
| 7 | Masih mode pesawat: tutup paksa lalu buka aplikasi (sesi tersimpan) | Layar "Sesi tidak dapat dimuat" + tombol **Coba lagi** seperti sebelumnya (perilaku bootstrap tidak berubah); banner tabs tidak tampil karena navigator belum dirender |
| 8 | Matikan mode pesawat, tekan **Coba lagi** | Masuk kembali tanpa login ulang |
| 9 | Layar login (logout dulu, lalu mode pesawat) | **Tanpa** banner offline (banner hanya di grup tabs) |
| 10 | Bandingkan Profil, Beranda, login dengan sebelumnya | Tampilan tidak berubah (tema hanya memakai nilai lama) |

## 10.4.7 Isu Terbuka (Task 10.4)

1. **Deteksi offline hanya `isConnected`** (keputusan reviewer): tidak membedakan "terhubung ke Wi-Fi tanpa internet". Konsekuensinya banner bisa hilang saat HP terhubung ke Wi-Fi LAN yang tidak punya jalur internet — namun backend memang di LAN, jadi ini sesuai kebutuhan.
2. **Pratinjau banner di `/dev` adalah override lokal** (`useState`), bukan mematikan NetInfo sungguhan; uji banner asli tetap lewat mode pesawat (skenario 1–2).
3. **Banner hanya di grup (tabs)**: layar login dan fase bootstrap/loading tidak menampilkan banner (fase loading bahkan belum merender navigator). Jika nanti diperlukan di semua layar, pindahkan ke root layout.
4. **ErrorView di `/dev` memakai hitungan lokal**; komponen itu sendiri tidak menyimpan state.
5. **`mapApiError` belum dipakai semua layar** — baru Profil (pull-to-refresh) dan tersedia untuk layar berikutnya; `mapLoginError` tetap untuk login.
6. **Warna/spasi di Beranda, login, dan LogView** masih hardcode (tidak disentuh task ini sesuai batasan "terapkan seperlunya").
7. **`npm audit`** moderate vulnerabilities dari dependency template Expo + transitive (isu lama).
8. Uji HP §10.4.6 **lulus** (dilakukan pemilik proyek; §10.4.9–10.4.11), termasuk setelah perbaikan penempatan banner.

---

## 10.4.8 Diagnostik NetInfo di `/dev` (menindaklanjuti laporan banner tidak muncul)

Laporan pengguna (uji HP, Expo Go): komponen di `/dev` tampil benar, tetapi **OfflineBanner asli tidak muncul** saat Wi-Fi dan data seluler dimatikan sekaligus, aplikasi tetap terbuka di tab.

Sesuai persetujuan, yang dilakukan **hanya menambah panel diagnostik** di `/dev` — **perilaku `OfflineBanner` tidak diubah sama sekali**.

### Isi panel "Status jaringan (NetInfo asli)"

1. Listener manual (`NetInfo.addEventListener`): nilai LIVE `isConnected`, `type`, `isInternetReachable`, jumlah event yang diterima, dan jam event terakhir.
2. Hook resmi `useNetInfo()`: `isConnected` dan `type`, tampil berdampingan dengan nomor 1 (menguji hipotesis H2).
3. `NetInfo.fetch()` sekali saat layar dibuka: hasil atau pesan kegagalannya (menguji hipotesis H3).
4. Tombol **"Baca ulang (NetInfo.refresh)"** — `NetInfo.refresh()` tersedia di netinfo v12 (`src/index.ts:77`).

### Diff `mobile/src/app/dev.tsx` (satu file)

```diff
+import NetInfo, { useNetInfo } from '@react-native-community/netinfo';
+
+function formatClock(date: Date): string { ... }
+type NetInfoSnapshot = { isConnected: string; type: string; isInternetReachable: string };
+function snapshotOf(state): NetInfoSnapshot { ... }
+
+function NetInfoDiagnosticPanel() {
+  const [listenerSnapshot, setListenerSnapshot] = useState({ '(menunggu)', ... });
+  const [listenerEventCount, setListenerEventCount] = useState(0);
+  const [listenerLastAt, setListenerLastAt] = useState('—');
+  const [fetchResult, setFetchResult] = useState('belum dijalankan');
+  const [refreshResult, setRefreshResult] = useState('belum dijalankan');
+  const netInfoHook = useNetInfo();
+
+  useEffect(() => {  // listener manual: hitung event + jam terakhir
+    const unsubscribe = NetInfo.addEventListener((state) => {
+      setListenerSnapshot(snapshotOf(state));
+      setListenerEventCount((n) => n + 1);
+      setListenerLastAt(formatClock(new Date()));
+    });
+    return () => unsubscribe();
+  }, []);
+
+  useEffect(() => {  // NetInfo.fetch() sekali saat layar dibuka
+    ...
+  }, []);
+
+  const handleRefresh = useCallback(() => { NetInfo.refresh()... }, []);
+  return (<View>... nilai LIVE listener vs hook vs fetch + tombol Baca ulang ...</View>);
+}
@@ UI layar /dev
+<Text style={styles.resultTitle}>Status jaringan (NetInfo asli)</Text>
+<NetInfoDiagnosticPanel />
```

Gaya baru `netInfoCard/netInfoTitle/netInfoLine` ditambahkan ke `StyleSheet` `dev.tsx`. Tidak ada file lain yang diubah; `OfflineBanner.tsx` dan `(tabs)/_layout.tsx` **tidak disentuh**.

### Pemeriksaan setelah penambahan

```text
$ cd mobile && npx tsc --noEmit
npm notice run mobile@1.0.0 npx
npm notice run tsc --noEmit

$ cd mobile && npx expo lint        # npx eslint .
npm notice run mobile@1.0.0 npx
npm notice run eslint .
```

```text
$ cd mobile && npx expo export --platform android
env: load .env
env: export EXPO_PUBLIC_API_URL
Using src/app as the root directory for Expo Router.
React Compiler enabled
...
_expo/static/js/android/entry-73caf2b4ad8214289e3bb40449e681e0.hbc (3.4MB)
› Files (1):
metadata.json (3.1KB)
Exported: dist
```

### Panduan uji HP untuk diagnosis — BELUM DIJALANKAN

**Penting: buka `/dev` lebih dulu selagi online, baru matikan Wi-Fi dan data seluler** (panel hanya membaca event saat layar terbuka; layar uji berada di luar grup (tabs), jadi tidak memengaruhi banner).

| # | Langkah | Yang diamati |
|---|---|---|
| 1 | Buka `/dev` saat online, catat tiga baris nilai | Baseline: `isConnected=true` di ketiga sumber (listener, hook, fetch) |
| 2 | Matikan Wi-Fi + data seluler (tetap di `/dev`) | Listener: apakah `isConnected` menjadi `false`? jumlah event bertambah? hook sama/different? |
| 3 | Tekan **Baca ulang** saat offline | Hasil `NetInfo.refresh()`: nilai `isConnected`/`type` |
| 4 | Nyalakan kembali, catat perubahan | Event masuk kembali dengan `isConnected=true`? |
| 5 | (Opsional) bandingkan dengan perilaku banner di tab | Banner tetap tidak muncul? laporkan nilai dari langkah 2 |

Hasil yang diharapkan **jelas**: bila `isConnected` di langkah 2 menjadi `false` namun banner tidak tampil → masalah di sisi render/pemasangan banner (H2). Bila `isConnected` tidak pernah menjadi `false` (tetap `true`/`null`, event tidak datang) → masalah data/event (H1). Bila `NetInfo.fetch()` gagal dengan error → modul native bermasalah di Expo Go (H3; opsi pengganti `expo-network` menunggu persetujuan).

### Isu Terbuka

1. **OfflineBanner tidak muncul saat offline (terbuka, sedang didiagnosis)** — laporan pengguna; panel diagnostik ditambahkan, penyebab menunggu hasil uji HP sesuai tabel §10.4.8.
2. Panel diagnostik hanya untuk mode dev (`/dev`); akan dipertahankan atau dihapus setelah akar masalah diketahui — keputusan menyusul.

---

## 10.4.9 Diagnostik NetInfo — hasil (pengguna, Expo Go)

Hasil pengujian panel diagnostik oleh pemilik proyek: **deteksi jaringan bekerja**. Saat offline di `/dev`: listener manual melaporkan `isConnected=false`, `type=none`, `isInternetReachable=false` (13 event diterima); `useNetInfo()` melaporkan `isConnected=false`, `type=none`; tombol Baca ulang melaporkan `isConnected=false`, `type=none`; `NetInfo.fetch()` saat online melaporkan `true/wifi`; pratinjau banner lokal di `/dev` tampil.

Kesimpulan: **H1 (data/event) dan H3 (modul native) gugur**. Yang gagal tetap banner asli di grup `(tabs)`.

## 10.4.10 Bug banner: penyebab, perbaikan, dan hasil uji HP

**Penyebab (H4).** Di `(tabs)/_layout.tsx`, `OfflineBanner` dirender sebagai **sibling langsung `<Tabs>` di dalam fragment** — tanpa `View` pembungkus. Fragment tidak menciptakan node layout di React Native, sehingga `Text` banner dan navigator tab (yang ber-perfuse `flex: 1`) "mengambang" tanpa struktur kolom eksplisit; navigator menutupi banner. Pratinjau di `/dev` tampil karena berada di dalam `ScrollView` (parent kolom jelas) — beda pohon render, komponen sama tanpa prop override.

**Perbaikan (commit `00cbe71`):**
- `(tabs)/_layout.tsx`: bungkus dengan `<View style={{ flex: 1 }}>` berisi `<OfflineBanner />` lalu `<Tabs />`.
- `OfflineBanner.tsx`: memakai hook resmi `useNetInfo()` (listener manual dihapus) — hook yang sama terbukti bekerja di panel diagnostik.
- Penanda sementara "[dev] isConnected" **tidak pernah masuk repo** (usulan diagnosis; tidak diterapkan karena hasil diagnosis sudah cukup). Panel diagnostik NetInfo di `/dev` **dipertahankan** untuk pengujian berikutnya.

**Uji di perangkat nyata (dilakukan oleh pengguna, Expo Go):**

| Skenario | Hasil dilaporkan |
|---|---|
| Banner muncul otomatis saat tidak ada internet di grup (tabs) | Sesuai |
| Banner hilang sendiri saat tersambung kembali | Sesuai |
| Penanda `[dev] isConnected` berubah true/false sesuai kondisi | Sesuai (penanda kini dihapus dari kode) |
| `/dev`: LoadingView, ErrorView (hitung "Coba lagi"), EmptyView, pratinjau banner | Tampil benar |

Pengecekan regresi (laporan pengguna):
1. Offline saat buka aplikasi → layar "Coba lagi" tanpa banner, lalu masuk tanpa login ulang: **OK**
2. Layar login tanpa banner: **OK**
3. Tidak ada regresi visual (Profil, Beranda, login): **OK**

## 10.4.11 Status Sprint 10 — SELESAI

Semua task lulus uji HP oleh pemilik proyek.

| Task | Isi | Status | Commit |
|---|---|---|---|
| 10.1 | AuthContext + login/logout | Selesai, lulus uji HP | `c92002d` |
| 10.2 | Tab + route guard | Selesai, lulus uji HP (bug loop `redirectTo` diperbaiki; `veridoc://` menunggu APK Sprint 13) | `d367cc7`, `7ab05ba`, `d7278c6` |
| 10.3 | Layar profil | Selesai, lulus uji HP (NIM/prodi menunggu keputusan) | `8f4b49d`, `2b2280a` |
| 10.4 | Komponen state + tema + offline | Selesai, lulus uji HP (banner diperbaiki via H4) | `18f5325`, `a845a41`, `00cbe71` |

**Isu Terbuka yang tersisa (lintas task):**

1. **NIM/prodi belum ditampilkan di profil** — menunggu keputusan; saran: tidak ditampilkan sampai diminta, opsi berikutnya endpoint turunan dari pengajuan terakhir (Task 10.3).
2. **Deep link skema `veridoc://`** belum diuji di perangkat (butuh APK/standalone build — Sprint 13); di Expo Go diuji via `exp://` dan berjalan (Task 10.2).
3. **Penghapusan device token saat logout** ditunda ke Sprint 12 (token push belum ada) (Task 10.1).
4. **Badge notifikasi** belum dibuat: backend belum punya endpoint jumlah belum dibaca; web menghitung di klien; keputusan di sprint notifikasi (Task 10.2).
5. **`mapApiError` baru dipakai di Profil**; layar lain menyusul saat memakai data nyata (Task 10.4).
6. **Warna/spasi Beranda, login, dan LogView masih hardcode** (belum ditema) (Task 10.4).
7. **Risiko early-return root layout** saat `loading`/`bootstrapError`: deep link `exp://` terbukti baik; `veridoc://` di APK belum (Task 10.2).
8. **`npm audit`** moderate vulnerabilities dari dependency template Expo + transitive (isu lama).
9. **Panel diagnostik NetInfo di `/dev`** dipertahankan untuk pengujian berikutnya (bisa dihapus belakangan).

---

## 10.4.12 Konfirmasi ulang banner pada kode ter-commit (dilakukan oleh pengguna)

Catatan pengguna: perubahan banner yang diuji sebelumnya sempat tidak tercatat di repo, sehingga dilakukan **uji ulang khusus pada kode yang ter-commit (`00cbe71`)** — di HP fisik Android memakai Expo Go setelah `expo start -c`, oleh pemilik proyek.

Hasil: **langkah 1–4 semuanya sesuai harapan** — banner kuning muncul otomatis saat tidak ada internet di grup (tabs), hilang sendiri saat tersambung kembali, dan komponen di `/dev` (LoadingView, ErrorView dengan hitungan "Coba lagi", EmptyView, pratinjau banner) tampil benar.

Dengan ini perilaku banner pada **kode yang benar-benar ter-commit** sudah terkonfirmasi; tidak ada output/screenshot yang disimpan di repo (laporan pengguna, tanpa output buatan).
