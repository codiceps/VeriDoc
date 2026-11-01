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
