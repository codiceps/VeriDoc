# Sprint 12 — Verifikasi (Task 12.0: Persiapan Development Build EAS)

> Status: **BELUM DIJALANKAN** untuk semua langkah EAS/Firebase/perangkat di bawah.
> Yang sudah dijalankan oleh agent (Langkah 2, tercatat di commit Task 12.0):
> `npx expo install --check` (Dependencies are up to date), `npx expo-doctor`
> (20/20 checks passed), `npx tsc --noEmit` (exit 0), `npx expo lint`
> (exit 0), `npx expo export --platform android` (exit 0, bundle 3.6MB).
>
> Cabang kerja: `feature/android-mobile`. Semua perintah dari folder `mobile/`.

## 12.0.1 Ringkasan perubahan Task 12.0 (dilakukan agent)

- `mobile/package.json`: dependensi baru via `npx expo install`:
  `expo-dev-client ~58.0.18`, `expo-notifications ~58.1.7`,
  `expo-camera ~58.0.14`, `expo-device ~58.0.5` (modul native ikut dalam
  development build agar tidak perlu build ulang saat Task 12.1B/12.2).
- `mobile/app.json`: `android.package = "com.codiceps.veridoc"`,
  `android.googleServicesFile = "./google-services.json"`, plugin
  `expo-notifications` (color `#208AEF`) dan `expo-camera` dengan teks izin
  kamera Bahasa Indonesia.
- `mobile/eas.json` (baru): `cli.appVersionSource: "remote"` + satu profil
  `development` (`developmentClient: true`, `distribution: "internal"`,
  `android.buildType: "apk"`). Profil preview/production dikerjakan Sprint 13.
- `google-services.json` **tidak dibuat** oleh agent — Anda yang menaruhnya di
  `mobile/google-services.json` dari Firebase (jangan di-commit bila berisi
  kredensial; lihat catatan §12.0.6).

## 12.0.2 Alur EAS — dijalankan pengguna (BELUM DIJALANKAN)

Jalankan berurutan dari `mobile/`. Hasil yang diharapkan dicantumkan per langkah.

| # | Perintah | Hasil yang diharapkan |
|---|---|---|
| 1 | `npx eas-cli --version` | Nomor versi eas-cli tercetak (instal global alternatif: `npm i -g eas-cli`). |
| 2 | `eas login` | `Logged in` / prompt email+password sukses; cek dengan `eas whoami` → nama akun Anda. |
| 3 | `eas init` | Project dibuat di expo.dev. **Perubahan file**: `projectId` (UUID) masuk ke `app.json` bagian `extra.eas.projectId` → commit terpisah setelahnya. Terminal juga menampilkan `Project ID` dan link project. |
| 4 | Taruh `mobile/google-services.json` | File hasil unduhan Firebase (Android app dengan package `com.codiceps.veridoc`). |
| 5 | `eas build --profile development --platform android` | Pertama kali: EAS menanyakan Android keystore → pilih **Create keystore** (dikelola EAS). Build masuk antrean cloud; link log + QR muncul. Status akhir `Finished`; unduh APK atau scan QR di HP. |
| 6 | Pasang APK di HP | Izin "Install unknown apps" diminta sekali; app "VeriDoc Mahasiswa" muncul di launcher, ikon splash biru `#208AEF` saat dibuka, lalu layar dev launcher menampilkan host Metro. |
| 7 | `npx expo start --dev-client` | Terminal Metro: `Waiting on http://<IP>:8081`; buka app di HP → dev launcher menampilkan "VeriDoc Mahasiswa" → tekan untuk memuat bundle. HP & laptop satu Wi-Fi; bila gagal konek, coba `npx expo start --dev-client --tunnel`. |

### 12.0.2a Uji pertama setelah app terbuka (WAJIB, lakukan dulu)

Login dari HP ke backend `http://<IP-laptop>:3001/api` harus berhasil.

- **Hasil diharapkan:** login sukses masuk ke tab utama. Build debug Android
  (development build) mengizinkan **cleartext HTTP**, jadi `http://` di jaringan
  lokal sah untuk profil development.
- **Bila gagal "Network request failed":** JANGAN mengubah konfigurasi diam-diam.
  Laporkan persis pesan errornya; diagnosis dijalankan terpisah
  (kemungkinan: IP berubah, firewall, HP/laptop beda jaringan) sebelum ada
  perubahan kode/konfigurasi.

### 12.0.2b Rute deep link untuk pengujian (dibaca dari struktur `src/app/`, bukan ingatan)

Struktur `src/app/`: `_layout.tsx`, `dev.tsx`, `(auth)/login.tsx`,
`(tabs)/index.tsx`, `(tabs)/profil.tsx`, `(tabs)/notifikasi.tsx`,
`(tabs)/pengajuan/{index,baru,sukses,[id]}.tsx`.

| Path | Rute Expo Router | Uji yang sama per Sprint 10 |
|---|---|---|
| `veridoc://` | `/` (tab index) | — |
| `veridoc://dev` | `/dev` (layar uji API, guard `__DEV__`) | Layar uji tampil |
| `veridoc://login` | `/login` | — |
| `veridoc://pengajuan` | `/pengajuan` (tab) | Tab Pengajuan |
| `veridoc://pengajuan/baru` | `/pengajuan/baru` | Form pengajuan |
| `veridoc://pengajuan/sukses` | `/pengajuan/sukses` | — |
| `veridoc://pengajuan/<id>` | `/pengajuan/[id]` (detail + timeline) | Detail pengajuan |
| `veridoc://profil` | `/profil` | Tab Profil |
| `veridoc://notifikasi` | `/notifikasi` | Tab Notifikasi |

Contoh perintah uji (HP terhubung adb):

```
adb shell am start -a android.intent.action.VIEW -d "veridoc://dev"
adb shell am start -a android.intent.action.VIEW -d "veridoc://pengajuan"
```

Menutup isu terbuka Sprint 10: deep link skema `veridoc://` baru bisa diuji
pada development build (di Expo Go hanya `exp://…/--/<rute>` yang jalan).

### 12.0.2c Rute `/dev` di development build

`__DEV__` tetap `true` pada development build (build debug), jadi guard
`__DEV__` rute `/dev` tetap lolos dan layar uji API + LogView tetap tersedia.
Penting untuk Task 12.1: token push dapat dilihat dari LogView.

## 12.0.3 Firebase / FCM V1 — ringkasan tanpa nilai rahasia (BELUM DIJALANKAN)

Dibutuhkan agar push (Task 12.1B) terkirim ke perangkat Android:

1. Buat project di [console.firebase.google.com](https://console.firebase.google.com) (free Spark cukup).
2. Tambah **Android app** dengan package persis `com.codiceps.veridoc`, lalu
   unduh `google-services.json` → taruh di `mobile/google-services.json`.
   (File ini berisi identifier, bukan kunci rahasia, tapi tetap tidak perlu
   di-commit; lihat §12.0.6.)
3. Firebase Console → ⚙️ Project settings → **Service accounts** →
   **Generate new private key** untuk admin SDK. File JSON kunci ini **rahasia**;
   simpan di luar repo dan JANGAN pernah di-commit atau ditempel ke chat.
4. Berikan ke backend: tempatkan file kunci service account di luar repo
   (mis. `backend/keys/`, yang sudah di-gitignore), lalu arahkan via variabel
   lingkungan backend (nama variabel mengikuti implementasi Task 12.1B).
5. Firebase Cloud Messaging API **V1** harus aktif (Project settings →
   Cloud Messaging API). Legacy server key tidak dipakai.
6. Uji kirim: `adb shell`/curl ke endpoint push backend setelah Task 12.1B —
   dicatat terpisah di sprint 12 task terkait.

## 12.0.4 Catatan `.env` dan EAS

`mobile/.env` **tidak ikut** ke cloud EAS (EAS hanya meng-upload repo, dan `.env`
di-gitignore). Konsekuensi:

- Profil `development` aman: Metro yang membaca `.env` dari laptop saat
  `npx expo start --dev-client`, jadi `EXPO_PUBLIC_API_URL` tetap terisi.
- Build `preview`/`production` (Sprint 13): bundle sudah ter-bake saat build,
  Metro tidak ikut. `EXPO_PUBLIC_API_URL` harus disetel via **EAS env**
  (`eas env:create` / `eas secret` — dijalankan pengguna, Sprint 13) atau ganti
  backend ke URL HTTPS publik (cleartext `http://` juga tak diizinkan build
  release). Dicatat sebagai prasyarat Sprint 13.

## 12.0.5 Risiko & fallback build (dari rencana 12.0)

- Antrean/kuota EAS free: tunggu antrean atau coba lagi di jam sepi.
- Build gagal karena config: perbaiki `app.json`/`eas.json` lalu build ulang
  (`eas build` lagi; log error di link build).
- Fallback tanpa cloud: `eas build --profile development --platform android --local`
  (butuh Java JDK + Android SDK di laptop).
- Selama APK belum jadi: Expo Go tetap dipakai untuk debug JS biasa (tanpa push).

## 12.0.6 Keamanan

- Jangan commit `mobile/google-services.json` (identifier Firebase) bila Anda
  ingin tetap konservatif — tambahkan ke `mobile/.gitignore` saat file ditaruh,
  keputusan diserahkan kepada Anda.
- Kunci service account FCM V1 (JSON private key) **rahasia**: luar repo,
  jangan commit, jangan tempel ke chat.
- `backend/uploads/` dan `backend/keys/` tetap dilarang di-commit.
- Kredensial (kata sandi, token, ENCRYPTION_KEY, isi `.env`) tidak pernah
  disimpan atau dicetak.

## 12.0.7 Checklist Task 12.0

| Butir | Status |
|---|---|
| Dependensi + plugin app.json + eas.json (agent) | Selesai (commit Task 12.0) |
| Pemeriksaan statis agent: install --check, expo-doctor, tsc, lint, export | Selesai — semua exit 0 |
| `eas init` + projectId masuk app.json | BELUM DIJALANKAN (pengguna) |
| `google-services.json` ditaruh pengguna | BELUM DIJALANKAN (pengguna) |
| `eas build --profile development --platform android` | BELUM DIJALANKAN (pengguna) |
| Pasang APK + login pertama dari HP (§12.0.2a) | BELUM DIJALANKAN (pengguna) |
| Uji deep link `veridoc://` (§12.0.2b) | BELUM DIJALANKAN (pengguna) |

## 12.0b Paginasi daftar pengajuan Mahasiswa — LOLOS UJI HP, dilakukan oleh pengguna

**Backend** (`backend/src/controllers/applicationController.js`, hanya `exports.list`, commit terpisah):
- Tanpa `page`/`limit`: jalur lama persis (`orderBy: { created_at: 'desc' }`, respons
  `{ success, message, data: { documents } }`) — kompatibel mundur untuk web
  `ApplicationList.jsx` & `DashboardMahasiswa.jsx` (pemanggil terverifikasi; BAAK/Kaprodi
  memakai endpoint `/api/baak`, `/api/kaprodi`, tidak tersentuh).
- Dengan `page` dan/atau `limit` (int; page ≥ 1, limit 1–50, default 1/20; tidak valid →
  AppError 400): `prisma.$transaction([findMany, count])`, `orderBy: [{ created_at: 'desc' },
  { id: 'desc' }]`, `skip=(page-1)*limit`, `take=limit`; respons ditambah
  `data.pagination = { total, page, limit, hasMore }` dengan `hasMore = page*limit < total`.
  Bentuk `{ success, message, data }` tidak berubah.

**Mobile** (ukuran halaman 20, `PAGE_SIZE` di `documents.ts`):
- `listMyDocuments(page?, limit?)` — tanpa argumen = jalur lama; dengan page = params
  `?page&limit`; mengembalikan `{ documents, pagination? }`; urutan tetap dirapikan
  `sortDocumentsNewestFirst` (commit e8519ca tetap berlaku; tidak konflik).
- Layar daftar `app/(tabs)/pengajuan/index.tsx`: ScrollView+map → **FlatList**
  (`ListHeaderComponent` judul + focusError; `ListFooterComponent` spinner "memuat lebih" +
  baris "Coba lagi" + tombol buat pengajuan; `ListEmptyComponent` EmptyView lama).
  `onEndReached` (threshold 0.5) dijaga `loadingMoreRef` + `hasMoreRef`; append halaman
  dibuang duplikat by id sebelum sort; **gagal halaman berikut TIDAK mengganti daftar**
  (hanya footer Coba lagi). Refresh/fokus ulang = halaman 1; respons halaman lama diabaikan
  lewat `requestSeq` (satu seq global utk load & loadMore). Guard `mountedRef`, LoadingView,
  ErrorView awal, EmptyView tetap berlaku.
- Pemanggil `listMyDocuments()` lain: hanya layar daftar ini (grep seluruh `mobile/src`:
  `api/documents.ts` + `app/(tabs)/pengajuan/index.tsx`). Beranda (`(tabs)/index.tsx`)
  tidak memanggilnya — tidak ada perilaku lain yang berubah.

**Uji yang dijalankan pengguna di HP (dicatat nanti sebagai "dilakukan oleh pengguna"):**
1. Daftar ≤ 20 item: tampil utuh, tanpa spinner "memuat lebih", tanpa Coba lagi.
2. > 20 item (buat ≥ 21 pengajuan): 20 tampil; gulir ke bawah → halaman 2 otomatis
   ter-append tanpa duplikat; item terbaru tetap di atas.
3. Pull-to-refresh: kembali ke 20 teratas; tidak dobel item.
4. Pengajuan baru → muncul di atas setelah kembali ke daftar (fokus ulang).
5. Matikan backend lalu gulir melewati halaman terakhir: muncul baris Coba lagi, daftar
   tetap utuh; nyalakan backend, ketuk Coba lagi → halaman berikut ter-append.
6. Web Mahasiswa (ApplicationList, Dashboard) masih tampil normal tanpa param (regresi).

**Verifikasi agent:** `node --check` backend OK; `npx tsc --noEmit` exit 0; `npx expo lint`
exit 0 (0 error, 0 warning); `npx expo export --platform android` exit 0 (bundle 3.6MB).

**Hasil uji (dilakukan oleh pengguna):** seluruh skenario 12.0b di atas LOLOS di HP,
diuji dengan akun berisi ratusan data (300+). Tanpa output/angka tambahan dari agent.

## 12.1A Push notification dari backend — LOLOS UJI (token invalid + push nyata sebagian), dilakukan oleh pengguna

- **Service baru** `backend/src/services/pushNotificationService.js`: Expo Push API
  `https://exp.host/--/api/v2/push/send` via `fetch` global (Node 22 di kontainer,
  TANPA expo-server-sdk/paket baru). Batch maks 100 per request; timeout 10 detik
  (AbortController); `channelId: "pengajuan"`, `sound: "default"`;
  `data` HANYA `{ documentId, status }` — tanpa hash/isi surat.
- **Penerima:** PEMILIK dokumen (user_id), 4 status: VERIFY_FORWARD ("Dokumen
  Diverifikasi" / "Menunggu tanda tangan Kaprodi."), SIGN_APPROVE ("Dokumen
  Selesai"), VERIFY_REJECT & SIGN_REJECT ("Pengajuan Ditolak" / "Ketuk untuk
  melihat alasannya." — body penolakan TANPA alasan). SUBMIT tetap tanpa push.
- **Titik panggil** (non-blocking `void ... .catch(() => {})`, setelah SSE lama,
  urutan proses/respons tidak berubah): baakController verify forward (:122),
  verify reject (:132), bulkVerify forward (:204) & reject (:214) — satu pesan per
  dokumen, TIDAK digabung; kaprodiController approve (:115), reject (:171),
  bulkApprove (:230), bulkReject (:300).
- **Error:** hanya `DeviceNotRegistered` pada TIKET KIRIM yang menghapus token
  (`deleteMany`); error lain (MessageTooBig, MessageRateExceeded, dll.) hanya
  dicatat. HTTP non-200/JSON rusak/timeout tertangkap di catch, tanpa unhandled
  rejection. Log ringkas, token disamarkan (6 karakter awal + ...), tanpa
  console.log respons mentah.
- **Keterbatasan tercatat:** receipt (`push/getReceipts`) TIDAK dicek — token
  tidak valid yang hanya terdeteksi lewat receipt tidak akan terhapus otomatis.
- **Uji sintaks kirim (dilakukan agent, skrip sekali pakai di luar repo, token
  dummy, tanpa DB):** HTTP 200; tiket: `{"status":"error","message":"\"ExponentPush
  Token[AAAAAA...\" is not a valid Expo push token","details":{"error":"DeviceNot
  Registered",...}}` — format tiket sesuai asumsi service.
- **Uji push nyata (di jalankan pengguna):** ubah status lewat web BAAK/Kaprodi
  dengan akun yang punya token terdaftar; sisip token tidak valid langsung di DB
  untuk menguji penghapusan otomatis. Hasil dicatat "dilakukan oleh pengguna".

**Hasil uji token invalid (dilakukan oleh pengguna):** token palsu
`ExponentPushToken[AAAA...]` disisipkan ke `device_tokens` untuk akun uji.
VERIFY_FORWARD dan VERIFY_REJECT (jalur BAAK): LOLOS — log
"[push] DeviceNotRegistered, hapus token Expone..." muncul di kedua jalur,
SELECT `device_tokens` setelahnya 0 rows, status dokumen berubah normal.

**Hasil push nyata (dilakukan oleh pengguna, satu perangkat fisik):** LOLOS —
VERIFY_FORWARD (BAAK meneruskan) dan SIGN_REJECT (Kaprodi menolak) tampil
sebagai banner foreground di HP; token terdaftar di `device_tokens`; kredensial
FCM V1 diunggah ke EAS. Latensi: uji pertama sempat terlihat jeda beberapa
detik, tidak terulang pada uji berikutnya (hampir instan) — dicatat apa adanya,
tidak dijadikan klaim performa.

**Belum diuji (ditulis apa adanya, lihat Isu Terbuka):** SIGN_APPROVE,
VERIFY_REJECT dengan token nyata, jalur bulk, ganti akun, izin ditolak.

## 12.1B Mobile menerima push — LOLOS UJI HP (sebagian), dilakukan oleh pengguna

- **File baru:** `src/notifications/pushRegistration.ts` (izin+channel+token+cache),
  `pushEvents.ts` (pub-sub refresh), `notificationGateway.tsx` (handler+listener+
  cold start+pending login), `src/api/deviceTokens.ts` (POST/DELETE kontrak;
  DELETE 404 = sukses). Diubah: `AuthContext.tsx` (register di login+bootstrap;
  logout await unregister dengan timeout ±5 dtk; session-expired tidak berusaha
  DELETE — POST upsert idempoten memindahkan kepemilikan token saat login
  berikutnya, dikonfirmasi dari `deviceTokenController.register`),
  `app/_layout.tsx` (gateway dalam tree guarded), layar daftar + detail
  (subscribe refresh push foreground), `notifikasi.tsx` (isi jujur: penjelasan,
  status izin TANPA meminta — dibaca ulang saat fokus/app aktif, status
  registrasi dari cache SecureStore, tombol `Linking.openSettings()`; tanpa
  riwayat/badge). **TANPA build ulang** (native sudah ada di build 12.0).
- **Detail dari node_modules (bukan ingatan):** `NotificationBehavior` memakai
  `shouldShowBanner`/`shouldShowList` (shouldShowAlert deprecated);
  `NotificationResponse.notification.request.identifier` untuk dedupe ketukan;
  `getLastNotificationResponseAsync` untuk cold start; channel dibuat SEBELUM
  meminta izin; `canAskAgain=false` → tidak meminta ulang; hanya perangkat fisik
  (`Device.isDevice`); projectId dari `Constants.expoConfig.extra.eas.projectId`,
  fallback `Constants.easConfig.projectId`, tanpa projectId → skip dengan log.
- **id Document = UUID** (schema.prisma `@default(uuid())`) → validasi
  documentId pakai regex UUID sebelum navigasi.
- **Skenario uji HP (dilakukan pengguna):**
  1. Login pertama: prompt izin muncul sekali; izinkan → log `[push] Token terdaftar: Expon...`; token tersimpan di device_tokens.
  2. Push nyata dari backend (ubah status via web): notifikasi muncul di HP, channel "pengajuan", suara default, teks per status sesuai 12.1A.
  3. Foreground: banner tampil; daftar/detail yang terbuka memuat ulang diam-diam tanpa spinner penuh dan tanpa dobel item (paginasi tetap benar).
  4. Ketuk notifikasi (foreground & background): detail pengajuan terbuka sesuai documentId; tidak terbuka dua kali (dedupe identifier).
  5. Cold start dari notifikasi: app terbuka langsung ke detail.
  6. Ketuk saat belum login: setelah login sukses, detail terbuka sekali.
  7. Logout: log `[push] Token dihapus: ...`; SELECT device_tokens token tersebut 0 rows.
  8. Tolak izin: tidak crash; tab Notifikasi menampilkan status "Tidak diizinkan" + tombol pengaturan berfungsi; login tetap sukses.
  9. Ganti akun: token milik akun baru (upsert), tidak ada kebocoran antar akun.
- **Verifikasi agent:** `tsc --noEmit` exit 0; `expo lint` exit 0 (0 error, 0
  warning); `expo export --platform android` exit 0.

**Hasil uji HP 12.1B (dilakukan oleh pengguna, satu perangkat fisik):** LOLOS —
izin notifikasi diminta dan diberikan; token terdaftar di `device_tokens`; push
VERIFY_FORWARD dan SIGN_REJECT tampil sebagai banner foreground; ketuk notifikasi
dari background membuka detail dokumen yang benar; cold start (ditutup paksa)
membuka detail yang benar; logout menghapus baris token; tombol "Buka pengaturan
sistem" bekerja; kredensial FCM V1 diunggah ke EAS.

**Isu Terbuka (belum diuji, ditulis apa adanya):**
- SIGN_APPROVE (tanda tangan Kaprodi) belum diuji dengan push nyata.
- VERIFY_REJECT oleh BAAK dengan token NYATA belum diuji (yang teruji: token invalid).
- Jalur bulk (bulkVerify/bulkApprove/bulkReject) belum diuji dengan push.
- Ganti akun di HP yang sama (upsert pindah kepemilikan token) belum diuji.
- Perilaku saat izin notifikasi ditolak belum diuji.
- Latensi push: uji pertama terlihat jeda beberapa detik, tidak terulang
  (hampir instan pada uji ulang); tidak dijadikan klaim performa.

## 12.2 Scan QR verifikasi publik di mobile — BELUM DIUJI DI HP

- **File baru:** `src/utils/qrCode.ts` (ekstraksi id terjangkar: HANYA UUID murni
  atau URL dengan path `/verify/<uuid>` — trailing slash/query boleh; teks lain
  yang memuat UUID DITOLAK; host tidak divalidasi), `src/api/verifyPublic.ts`
  (instance axios sendiri via `create`: TANPA Authorization, TANPA interceptor
  refresh; `validateStatus` 200/404 sebagai hasil; 429 dan jaringan/timeout
  kategori terpisah), `src/app/scan-qr.tsx` (layar pindai). Diubah:
  `(tabs)/index.tsx` (tombol "Pindai QR Verifikasi"), `app/_layout.tsx`
  (`scan-qr` di dalam `Stack.Protected authenticated` — hanya Mahasiswa login;
  guard lain tidak berubah). **Tanpa build ulang** (native expo-camera +
  plugin izin sudah dibake di build 12.0).
- **Perilaku:** penjelasan sebelum meminta izin; ditolak → tombol coba lagi bila
  `canAskAgain`, `Linking.openSettings()` bila tidak; `CameraView` +
  `barcodeScannerSettings {barcodeTypes:['qr']}`; kunci pemindaian via state
  (`scanLocked`) sampai "Pindai lagi"; kamera mati saat layar blur DAN saat
  AppState bukan active; input manual UUID/URL dengan pola sama; hasil state
  lokal, TIDAK disimpan permanen; klien TIDAK menghitung hash/tanda tangan dan
  SELALU memanggil API miliknya (EXPO_PUBLIC_API_URL), tidak pernah URL dari QR.
- **Tampilan hasil:** status keseluruhan (terverifikasi / belum dapat diverifikasi
  / tidak valid — dibedakan dari 404, 429, gagal jaringan yang punya pesan dan
  tombol coba lagi sendiri); `verification_details` LENGKAP apa adanya
  (all_fields_match, root_hash_match, signature_valid, chain_valid,
  certificate_status); daftar `fields[]` dengan nilai apa adanya (paritas web,
  termasuk NIM); penandatangan (issued_to, issuer, masa berlaku). QR asing →
  "QR bukan dokumen VeriDoc"; 404 → "Dokumen tidak ditemukan".
- **Data publik dari endpoint (dilaporkan):** `fields[].value` berisi isi
  pengajuan (nama, NIM, IPK, dll — memang dirancang publik, paritas web
  PublicVerify); TIDAK ada kredensial/hash/signature_value/user_id di respons.
- **Skenario uji HP (dilakukan pengguna; QR dari PDF di layar laptop):**
  1. QR asli dokumen SELESAI → terverifikasi, semua detail ✓, field cocok.
  2. Field diubah langsung di DB → "tidak valid" dengan field TIDAK_VALID ditandai dan root_hash_match/signature_valid sesuai.
  3. QR asing (URL lain/UUID salah) → "QR bukan dokumen VeriDoc"; input manual teks yang mengandung UUID tapi bukan pola → ditolak.
  4. Input manual UUID/URL valid → hasil sama dengan pindai.
  5. Izin kamera ditolak → panel alternatif; canAskAgain=false → tombol pengaturan sistem berfungsi.
  6. Dokumen belum SELESAI → netral dengan message backend.
  7. Layar blur/app background → kamera berhenti; kembali → aktif lagi.
- **Verifikasi agent:** `tsc --noEmit` exit 0; `expo lint` exit 0 (0 error,
  0 warning); `expo export --platform android` exit 0.

### 12.2 Temuan & perbaikan (12.2-fix) — BELUM DIUJI DI HP

- **Temuan:** FRONTEND_URL berisi daftar origin dipisah koma → isi QR di PDF
  menjadi `http://localhost:5173,http://localhost:5174/verify/<uuid>` dan mobile
  menolaknya (aturan 12.2 terlalu ketat).
- **Perbaikan backend** (`signingService.js` sekitar baris 416): ambil HANYA
  origin pertama dari FRONTEND_URL (split koma, trim, buang slash akhir),
  fallback `http://localhost:5173`. Hash/tanda tangan TIDAK berubah — dari kode:
  hash dihitung dari data_fields di awal fungsi, tanda tangan dari root_hash;
  verifyUrl hanya dipakai sebagai gambar QR di PDF. Dokumen lama tetap terbaca
  karena regex mobile kini menerima pola koma. Kontainer tidak direstart
  (hot reload); QR baru memakai origin pertama.
- **Perbaikan mobile** (`utils/qrCode.ts`): terima UUID murni ATAU teks tanpa
  spasi berawalan http(s):// yang BERAKHIR `/verify/<uuid>` (trailing slash/query
  boleh); UUID di tengah teks lain tetap DITOLAK; URL dari QR tetap tidak pernah
  dipanggil.
- **Hasil ekstraksi 5 contoh (agent):** UUID murni → id; URL normal → id; koma
  gabungan `...5173,http://...5174/verify/<uuid>` → id; URL slash akhir → id;
  teks acak ber-UUID di tengah → null (ditolak).

### 12.2 Temuan & perbaikan kedua (12.2-fix2) — BELUM DIUJI DI HP

- **Bug 1 (12x request per pindaian):** kunci pemindaian lama berbasis state
  (`scanLocked`) — frame kamera berikutnya datang sebelum state ter-update,
  sehingga satu pindaian memicu banyak `GET /api/verify`. Perbaikan: kunci
  SINKRON `useRef` (`scannedRef` cek+set di awal `onBarcodeScanned` SEBELUM
  setState/await) + penjaga request berjalan (`inFlightRef` — verify kedua
  dengan request sama diabaikan). Ref hanya dibaca/di-set di handler/effect
  (lint "cannot access refs during render" tetap lulus); render kamera memakai
  state `hasResult`. "Pindai lagi"/tutup hasil mereset kedua ref.
- **Bug 2 (input manual tanpa hasil di HP):** penyebab yang ditemukan dan
  diperbaiki: (a) tombol "Periksa" tertutup keyboard/nav bar — ditambah
  `KeyboardAvoidingView` (iOS padding) + `paddingBottom` dinamis dari
  `useSafeAreaInsets` + `keyboardShouldPersistTaps="handled"`; (b) submit manual
  kini lewat penjaga ref yang sama (tidak terblokir kondisi tampilan);
  (c) teks di-trim keras: newline, spasi beruntun, zero-width (U+200B-200D) dan
  BOM dibuang SEBELUM validasi (paste sering membawa karakter tak terlihat);
  (d) hasil di-scroll ke layar (`scrollToEnd`) setelah submit selesai; tombol
  "Periksa" kini punya umpan balik loading ("Memeriksa...", disabled) dan pesan
  jelas bila input tidak valid ("QR bukan dokumen VeriDoc").
- **Verifikasi agent:** `tsc --noEmit` exit 0; `expo lint` exit 0 (0 error,
  0 warning); `expo export --platform android` exit 0.

### 12.2 Temuan & perbaikan ketiga (12.2-fix3) — BELUM DIUJI DI HP

- **Bug 1 (submit manual kedua tanpa hasil):** penyebab pasti dari kode —
  `scannedRef` di-set `true` pada submit manual pertama dan TIDAK pernah
  di-reset di jalur manual (hanya di "Pindai lagi"/`openScanner`), sehingga
  submit kedua selalu ditolak guard `scannedRef.current` hingga layar
  ditinggalkan lalu dibuka lagi. Perbaikan: submit manual = permintaan berdiri
  sendiri — hasil/pesan lama dibersihkan, kunci di-reset di awal submit;
  `inFlightRef` tetap dilepas di `finally`; `requestSeqRef` baru membuat
  respons request lama kalah dari yang lebih baru. Kunci pindaian kamera tetap
  mencegah request ganda. "Pindai lagi" tidak lagi diperlukan untuk memeriksa
  UUID lain.
- **Bug 2 (keyboard Android menutupi kolom):** `KeyboardAvoidingView` kini
  `behavior="height"` di Android (padding iOS tetap); `paddingBottom` dinamis
  dari `useSafeAreaInsets` dipertahankan; kolom isian + tombol di-scroll ke
  area terlihat saat fokus (TextInput `onFocus`) dan saat layout berubah
  (View `onLayout` → scrollToEnd); keyboard di-dismiss setelah submit agar
  hasil terlihat.
- **Bug 3 (pesan input tidak valid):** pesan khusus di bawah kolom — "Teks ini
  bukan kode atau URL verifikasi VeriDoc. Tempel UUID dokumen atau URL yang
  berakhir /verify/uuid." — muncul TANPA request ke backend (teks kosong/acak/
  UUID di tengah kalimat ditolak lokal), hilang otomatis saat teks diubah,
  dan area pesan di-scroll agar terlihat tanpa scroll manual.
- **Verifikasi agent:** `tsc --noEmit` exit 0; `expo lint` exit 0 (0 error,
  0 warning); `expo export --platform android` exit 0.

### 12.1B Perbaikan channel (12.1-fix) — BELUM DIUJI DI HP

- **Temuan:** notifikasi masuk ke bilah tetapi tidak melayang sebagai banner
  (heads-up) saat aplikasi foreground. Dugaan: channel "pengajuan" berimportance
  DEFAULT; channel Android tidak bisa diubah setelah dibuat dan id sama
  memulihkan pengaturan lama.
- **Perbaikan (satu commit backend+mobile karena saling bergantung):** channel
  baru **"pengajuan_v2"** — `AndroidImportance.HIGH` (enum terverifikasi dari
  node_modules: HIGH=6, MAX=7), nama "Notifikasi Pengajuan", `sound: 'default'`,
  `enableVibrate: true` + `vibrationPattern`; tetap dibuat SEBELUM meminta izin
  (urutan lama dipertahankan). Channel "pengajuan" lama TIDAK dihapus.
  `pushNotificationService.js`: HANYA `channelId` → "pengajuan_v2", perilaku
  lain tidak berubah.
- **Cek kode:** `setNotificationHandler` foreground SUDAH `shouldShowBanner:
  true` + `shouldShowList: true` + `shouldPlaySound: true` (notificationGateway)
  — tidak ada pengaturan lain yang mencegah heads-up selain importance channel.
- **Verifikasi agent:** `node --check` OK; `tsc --noEmit` exit 0; `expo lint`
  exit 0 (0 error, 0 warning); `expo export --platform android` exit 0.
  TANPA build ulang (perubahan JS).

### 12.1B Perbaikan channel kedua (12.1-fix2) — BELUM DIUJI DI HP

- **Temuan:** `setNotificationChannelAsync(..., { sound: 'default', ... })`
  menimbulkan Console Error dev build: "expo-notifications: Custom sound
  'default' not found in native app". Dari kode native terverifikasi
  (AndroidXNotificationsChannelManager): kunci `sound` pada channel DIBACA
  sebagai nama file kustom (`mSoundResolver.resolve(filename)`), sehingga
  string 'default' dicari sebagai file dan tidak ada. TANPA kunci `sound` →
  `Settings.System.DEFAULT_NOTIFICATION_URI` = **suara bawaan sistem**
  (bukan senyap); hanya `sound: null` yang berarti senyap.
- **Perbaikan:** channel baru **"pengajuan_v3"** TANPA properti `sound`
  (importance HIGH, nama "Notifikasi Pengajuan", enableVibrate + vibration
  pattern dipertahankan; tetap dibuat SEBELUM meminta izin). Channel lama
  (pengajuan, pengajuan_v2) dibiarkan. Backend: `channelId` → "pengajuan_v3";
  pesan push TETAP berisi `sound: 'default'` (benar untuk Expo Push API).
- **Sumber lain nilai `sound:` di mobile/src:** hanya di
  `notificationGateway.tsx` (`setNotificationHandler`, `shouldPlaySound: true`
  — boolean, bukan nama file; TIDAK memicu error serupa) dan payload push
  backend. Tidak ada perubahan handler.
- **Verifikasi agent:** `node --check` OK; `tsc --noEmit` exit 0; `expo lint`
  exit 0 (0 error, 0 warning); `expo export --platform android` exit 0.
  TANPA build ulang (perubahan JS).

## 12.3 Tabel rekap uji Sprint 12 (semua hasil DILAKUKAN OLEH PENGGUNA, satu HP fisik)

| # | Skenario | Hasil diharapkan | Hasil aktual | Bukti (dilakukan oleh pengguna) |
|---|---|---|---|---|
| 1 | Push foreground | Banner melayang; daftar ikut refresh | LULUS | Log: "[push] status=VERIFY_FORWARD doc=5c163033... tiket ok=1 error=0" |
| 2 | Push background | Suara dan getar masuk | LULUS | (di HP, oleh pengguna) |
| 3 | Push aplikasi ditutup paksa | Notifikasi masuk | LULUS | (di HP, oleh pengguna) |
| 4 | Ketuk notifikasi → detail dokumen benar | Detail terbuka sesuai documentId | LULUS | Foreground, background, dan cold start (di HP) |
| 5 | Izin notifikasi ditolak | Aplikasi tetap normal, tidak crash | LULUS | (di HP, oleh pengguna) |
| 6 | Logout | Baris device_tokens hilang; push tidak masuk setelahnya | LULUS | (di HP, oleh pengguna) |
| 7 | Login di HP lain, akun sama | Token berpindah akun | TIDAK DIUJI | Hanya satu perangkat fisik tersedia |
| 8 | Token tidak valid | Token terhapus otomatis | LULUS | Token palsu disisipkan di DB; jalur VERIFY_FORWARD & VERIFY_REJECT; log "[push] DeviceNotRegistered, hapus token Expone..."; SELECT device_tokens sesudahnya (0 rows) |
| 9 | Expo/jaringan gagal | Status berubah normal; push gagal tidak mengganggu | LULUS | Wi-Fi laptop dimatikan, status berubah normal menjadi Menunggu tanda tangan; log kegagalan push tidak dicatat sebagai bukti |

**Catatan lain (dilakukan oleh pengguna):**
- SIGN_APPROVE terbukti terkirim — log: "[push] status=SIGN_APPROVE doc=5cf5cd06... tiket ok=1 error=0".
- Banner melayang bekerja setelah channel "pengajuan_v3" (importance HIGH, tanpa properti sound).
- Latensi push bervariasi dari hampir instan sampai sekitar 5 detik — pengamatan, bukan klaim umum.

**Ringkasan 12.2 (scan QR):** tetap seperti butir 12.2 yang sudah ada; hasil uji: LULUS (dilakukan oleh pengguna).

## Isu Terbuka Sprint 12

- (a) Skenario 7 (login di HP lain, akun sama) tidak diuji — hanya satu perangkat fisik.
- (b) Receipt Expo tidak dicek; token invalid hanya terhapus bila tiket kirim langsung menyebut DeviceNotRegistered.
- (c) QR berisi alamat localhost sehingga tidak bisa dibuka dari luar aplikasi; Google Lens tidak menampilkan hasil.
- (d) Jalur bulk dan tolak oleh BAAK dengan token nyata tidak diuji.
- (e) Badge notifikasi dan riwayat notifikasi ditunda (backend tanpa endpoint).
- (f) Channel lama "pengajuan" dan "pengajuan_v2" tertinggal di perangkat uji.
- (g) Verifikasi publik menampilkan nilai field apa adanya (NIM) demi paritas dengan web.
- (h) 16 paket Expo SDK 58 punya versi patch lebih baru dan belum diperbarui.
- (i) Rate limit verify 30/menit.
