# Sprint 13 — Verifikasi (Task 13.2: Build APK rilis / profil preview)

> Status: **APK build pertama SUDAH DIBANGUN DAN DIUJI — LULUS, dilakukan oleh
> pengguna** (satu HP fisik, hotspot HP + HTTP cleartext, tanpa kabel dan tanpa
> dev server). Ukuran APK 126 MB. LULUS semua: login, pengajuan dengan
> lampiran, push notifikasi, unduh + simpan/bagikan PDF, scan QR dari PDF,
> input manual UUID, QR asing. Catatan: APK ini memakai IP 10.119.36.198 yang
> tertanam; **build final nanti harus diuji ulang**. Masukan UI tercatat di
> Isu Terbuka (§13.2.7).
> Yang sudah dijalankan oleh agent (tercatat di commit Task 13.2):
> `npx expo config --type public` dua kali (tanpa variabel & dengan
> `EAS_BUILD_PROFILE=preview`), `npx expo-doctor`, `npx tsc --noEmit`,
> `npx expo lint`, `npx expo export --platform android` — ringkasan di bawah.
>
> Cabang kerja: `feature/chain-validation-port-migration`. Perintah dari `mobile/`.

## 13.2.1 Perubahan (dilakukan agent)

- `mobile/package.json` + lock: `npx expo install expo-build-properties`
  (58.0.12, + semver turunan) — SATU paket baru, tanpa --fix.
- `mobile/app.json`: hapus `android.permissions` statis (RECORD_AUDIO/CAMERA);
  CAMERA tetap dari plugin expo-camera; plugin expo-camera ditambah
  `recordAudioAndroid: false` (opsi resmi dari
  `node_modules/expo-camera/plugin/build/withCamera.js`: `recordAudioAndroid &&
  'android.permission.RECORD_AUDIO'`).
- `mobile/app.config.js` (baru): membungkus `app.json.expo`; hanya bila
  `process.env.EAS_BUILD_PROFILE === 'preview'` menambah plugin
  `expo-build-properties` dengan `android.usesCleartextTraffic: true`.
  Sumber EAS_BUILD_PROFILE: docs resmi EAS — "EAS Build Runtime Environment"
  (docs.expo.dev/build-reference/environment-variables), environment build
  cloud menyediakan EAS_BUILD_PROFILE. Di luar EAS variabel itu tidak ada.
- `mobile/eas.json`: profil `preview` baru (`distribution: "internal"`,
  `android.buildType: "apk"`, `env.EXPO_PUBLIC_API_URL =
  "http://10.119.36.198:3001/api"`). Profil `development` tidak berubah.

## 13.2.2 Bukti config (dilakukan agent, `npx expo config --type public`)

| Kondisi | build-properties | usesCleartextTraffic | RECORD_AUDIO | CAMERA | extra.eas.projectId |
|---|---|---|---|---|---|
| Tanpa variabel (lokal/dev) | tidak ditambahkan (statis) | tidak ada | 0 | ada | ada (883bf0ff-...) |
| EAS_BUILD_PROFILE=preview | ada + plugin | true | 0 | ada | ada (883bf0ff-...) |

POST_NOTIFICATIONS dan INTERNET ditambahkan otomatis oleh plugin/native
(expo-notifications manifest), bukan via app.json. Tidak ada folder android/
yang dibuat (tanpa prebuild permanen).

## 13.2.3 Langkah build — dijalankan pengguna (BELUM DIJALANKAN)

| # | Perintah | Hasil yang diharapkan |
|---|---|---|
| 1 | Pastikan backend jalan di laptop (`docker ps` → sivaliddoc-backend port 3001) | Container aktif; `curl http://localhost:3001/api/health` sukses dari laptop |
| 2 | HP tersambung ke hotspot laptop & HP dan laptop di jaringan sama; cek IP laptop (`ipconfig`) | IP = 10.119.36.198 (bila berubah → update eas.json lalu build ulang) |
| 3 | `eas build --profile preview --platform android` (dari mobile/) | Build cloud masuk antrean; selesai `Finished`; unduh APK dari link/QR |
| 4 | Pasang APK di HP | APK preview MENGGANTIKAN dev build (package & keystore sama: com.codiceps.veridoc); app "VeriDoc Mahasiswa" v1.0.0 |
| 5 | HP pakai hotspot laptop | Bila pakai Wi-Fi lain, backend tak terjangkau |

## 13.2.4 Daftar uji APK (dilakukan pengguna, catat hasilnya)

1. Login mahasiswa (HTTP cleartext ke backend hotspot).
2. Buat pengajuan + upload berkas syarat.
3. Push: ubah status via web (verify forward/tolak, sign approve/tolak) — banner heads-up (channel pengajuan_v3).
4. Unduh PDF dokumen SELESAI + buka.
5. Scan QR dari PDF di layar laptop → hasil per field.
6. Simpan/bagikan PDF lewat expo-sharing.
7. Logout → device_tokens baris hilang.
8. Rute /dev TIDAK tersedia (build rilis, `__DEV__` false).

## 13.2.5 Catatan keamanan

- Cleartext HTTP HANYA pada profil preview (`usesCleartextTraffic: true` via
  EAS_BUILD_PROFILE=preview), HANYA untuk demo sidang di jaringan hotspot;
  profil development (exp://, localhost) dan build rilis masa depan tidak
  cleartext. Jangan dibagikan ke pihak luar.
- IP laptop harus dicek ulang H-1 dan hari-H sidang; bila IP berubah,
  update `eas.json` → build ulang APK.
- Token push di log disamarkan (6 karakter awal); JWT di-redact oleh
  `redactTokensInText` di api/client.ts.

## 13.2.6 Checklist Task 13.2

| Butir | Status |
|---|---|
| expo-build-properties + app.config.js + eas.json preview + RECORD_AUDIO off | Selesai (commit agent) |
| Bukti config dua kondisi (config --type public) | Selesai (13.2.2) |
| `eas build --profile preview --platform android` | BELUM DIJALANKAN (pengguna) |
| Pasang APK + daftar uji 13.2.4 | BELUM DIJALANKAN (pengguna) |

## 13.2.7 Hasil uji APK build pertama (dilakukan oleh pengguna)

Skenario LULUS semua (satu HP fisik, hotspot HP + cleartext, tanpa kabel/dev
server): login; pengajuan dengan lampiran; push notifikasi; unduh dan
simpan/bagikan PDF; scan QR dari PDF; input manual UUID; QR asing.
Ukuran APK: **126 MB**. APK memakai IP 10.119.36.198 tertanam — build final
nanti harus diuji ulang.

### Isu Terbuka — masukan UI pengguna (untuk Task poles UI 13.0)

1. Tombol "Buat pengajuan" berada di bawah daftar — harus digulir dulu.
2. Beranda masih placeholder ("Konten beranda menyusul").
3. Unduh PDF tidak punya opsi simpan ke perangkat.
4. Input UUID manual dinilai repot.
5. Aturan bisnis SKL: penandatangan SKL seharusnya Wakil Ketua I Bidang
   Akademik, bukan Kaprodi (klarifikasi pengguna). Saat ini sistem
   menandatangani semua jenis surat lewat peran Kaprodi. Perubahan DITUNDA;
   belum dikerjakan dan belum dirancang.

## 13.0 Poles UI sebelum build final — BELUM DIBUILD / BELUM DIUJI DI HP

- **Tombol "Buat pengajuan"** pindah dari footer daftar ke baris header atas
  (judul + tombol prima "Buat" selalu terlihat tanpa scroll). Paginasi 12.0b,
  EmptyView, focus-error tidak tersentuh; tombol lama di footer dihapus
  (testID `buat-pengajuan-baru` kini hanya 1 di file — hasil grep).
- **Beranda** baru: sapaan nama + arahan singkat, tombol "Buat pengajuan baru",
  pintasan "Lihat semua pengajuan", tombol "Pindai QR Verifikasi". Placeholder
  "Konten beranda menyusul" dan petunjuk layar /dev dihapus dari tampilan.
  Warna hardcode yang identik dengan token tema diganti token
  (`#1d4ed8` → `colors.primary`, latar `colors.background`); login tidak disentuh.
- **"Simpan ke perangkat"** (detail, SELESAI): SAF `expo-file-system/legacy`
  (StorageAccessFramework — di SDK 58 masih diekspor penuh; bukti dari
  node_modules: `legacy/FileSystem.d.ts` baris 58 `writeAsStringAsync`,
  baris 303 `namespace StorageAccessFramework`, `EncodingType` di types:215;
  modul native `ExponentFileSystem` sudah ada di build 12.0 — tanpa paket/izin
  baru). Alur: tombol → pemilih folder sistem → tulis
  `<jenis-surat-slug>-<8awalID>.pdf` (byte → base64 per chunk 0x8000, tanpa
  spread array besar) → inline "PDF tersimpan di folder yang Anda pilih.".
  Batal pemilih → diam. Gagal tulis → berkas kosong dihapus + pesan
  "Gagal menyimpan: ... coba lagi". Tombol "Simpan / Bagikan PDF" tetap ada
  di atasnya. Petunjuk: "Android 11 ke atas tidak mengizinkan memilih folder
  Unduhan langsung; pilih atau buat subfolder, atau folder Dokumen."
  Cache privat tetap dibersihkan clearPdfCache seperti sebelumnya.
- **Scan QR:** input manual dilipat (toggle "+ Masukkan kode manual"; seluruh
  logika fix3 — kunci ref, keyboard, pesan invalid — tidak berubah). Tombol
  "Pilih gambar QR" (expo-document-picker type image/*, sudah di build native;
  TANPA izin kamera) → `Camera.scanFromURLAsync(uri, ['qr'])` (API terverifikasi
  dari node_modules; batasan Android: QR harus mengisi mayoritas gambar).
  Pesan: QR tak terbaca → "Kode QR tidak terbaca. Pastikan QR memenuhi sebagian
  besar gambar (potong gambar lebih dulu)."; QR bukan VeriDoc →
  "QR bukan dokumen VeriDoc."; batal picker → diam. Validasi
  extractDocumentId sama dengan kamera; kunci scannedRef/inFlightRef tetap;
  URL dari QR tetap tidak pernah dipanggil.
- **Skenario uji HP (dilakukan pengguna, setelah build ulang preview):**
  1. Daftar: tombol "Buat" di header terlihat tanpa scroll; paginasi tetap jalan; tidak ada tombol ganda.
  2. Beranda: 4 elemen baru; tidak ada teks placeholder/dev.
  3. Simpan ke perangkat: pilih folder → file muncul di folder pilihan; buka → PDF valid.
  4. Batal pemilih folder → tanpa pesan, tanpa berkas.
  5. Coba simpan lalu tolak izin/hapus folder → pesan gagal + Coba lagi.
  6. Pindai dari gambar potongan QR → hasil verifikasi muncul.
  7. Pindai dari tangkapan layar halaman penuh → pesan QR tidak terbaca.
  8. QR asing dari gambar → "QR bukan dokumen VeriDoc."
  9. Manual lipat: buka → kolom muncul; keyboard tidak menutupi; invalid → pesan.
- **Keterbatasan tercatat:** pindai dari gambar mensyaratkan QR mengisi
  sebagian besar gambar (batas ML Kit/scanFromURLAsync); saran pengembangan:
  unggah PDF ke verifikasi publik (endpoint backend belum ada).
- **Butir kecil (a)–(e) poin 5 rencana dicatat sebagai Isu Terbuka, tidak dikerjakan.**
- **Verifikasi agent:** `tsc --noEmit` exit 0; `expo lint` exit 0 (0 error,
  0 warning); `expo export --platform android` exit 0. TANPA modul native baru
  → cukup build preview biasa.

## 13.5a Tema + shell (app bar, tab, mode gelap) — BELUM DIUJI DI HP

- **ThemeProvider** (`src/theme/ThemeProvider.tsx`): mode `system|light|dark`;
  ikut sistem bila belum dipilih; pilihan tersimpan di SecureStore
  `veridoc_theme`; render tidak diblokir (mulai dari sistem, preferensi
  diterapkan setelah dibaca); tombol tema app bar = terang<->gelap eksplisit
  (pilihan 3 arah di Profil = 13.5c). `constants/theme.ts` = token acuan
  `mobil_ui.html` (`:root` terang + `[data-theme=dark]` gelap); `colors`
  legacy = terang (kompatibilitas bertahap); tipe widened agar light/dark
  sama tipe.
- **App bar** (`components/AppBar.tsx`): logo kotak "V" brand, judul layar,
  lonceng → `/notifikasi` (TANPA titik merah), tombol tema (moon/sunny),
  avatar inisial → `/profil`. Dipasang di tiap tab; rute push tetap tanpa bar.
- **Tab bar:** Beranda, **Riwayat** (path tetap `/pengajuan`), Profil.
  Notifikasi keluar tab via `href: null` (terverifikasi dari expo-router
  terpasang: `layouts/TabsClient.d.ts` `href?: Href | null`). Rute
  `/notifikasi` tetap; dibuka dari lonceng. Tab bar dipakai standar
  expo-router (backgroundColor/border ikut tema; tanpa tab bar kustom).
  Tab Cari dan FAB = 13.5b.
- **Toast ditunda** (dibuat saat dipakai 13.5b/13.5c; tidak ada kode mati).
  Reanimated 4.7.1 sudah terpasang & terimpor — dipakai bila perlu, tanpa
  paket baru; gradien avatar diganti warna solid (colors.avatar).

### Skenario regresi (dilakukan pengguna di HP, setelah build ulang dev)

1. Tema terang: semua layar (login, beranda, riwayat, detail, form, sukses,
   profil, notifikasi, scan-qr, dev) kontras cukup; tidak ada teks hilang.
2. Mode gelap: sama seperti (1) — status hijau/kuning/merah terbaca;
   app bar & tab bar ikut gelap.
3. Tombol tema: terang<->gelap langsung; pilihan bertahan setelah app
   ditutup (SecureStore); "system" mengikuti pengaturan perangkat.
4. Lonceng membuka /notifikasi; tombol Kembali kembali ke tab sebelumnya;
   `veridoc://notifikasi` tetap membuka halaman; tidak ada loop redirect.
5. Deep link `veridoc://` semua path tetap: /, /pengajuan, /pengajuan/baru,
   /pengajuan/sukses, /pengajuan/[id], /profil, /notifikasi, /scan-qr, /login.
6. Ketuk push & cold start membuka detail dokumen yang benar.
7. Keyboard di scan-qr dan formulir tidak menutupi input (fix lama tetap).
8. Paginasi daftar tetap: 20/halaman, onEndReached, pull-to-refresh, Coba lagi.
9. testID lama tetap (buat-pengajuan-baru, simpan-bagikan-pdf,
   simpan-ke-perangkat, pilih-gambar-qr, toggle-manual, periksa-manual, dll).

### 13.5a-fix — migrasi warna lengkap ke token tema

- SEMUA layar/komponen non-dev kini memakai `useTheme()` + token
  (`ok/warn/err` + soft untuk kartu status; teks dan latar berpasangan dari
  token yang sama). `PlaceholderScreen.tsx` dihapus (tidak terpakai).
- **Bukti grep (agent):** HEX SISA = kosong di mobile/src (kecuali `dev.tsx`,
  `LogView.tsx`, `constants/theme.ts`); IMPORT colors STATIS SISA = kosong.
- Kartu status: wait→warnSoft/warning, process→infoSoft/info,
  done→okSoft/ok, error→errSoft/danger — terbaca di terang dan gelap.
- Perbaikan kecil selama migrasi: `PlaceholderScreen` dihapus; hook hook
  sub-komponen (BackLink, StatusChip, ReviewRow, ManualInput, RetryButton,
  ResultCard, InfoRow, FieldInput) ikut tema; `deps renderItem [colors]`.

- **13.5a-fix2 — crash start dev build:** "useTheme harus dipakai di dalam
  ThemeProvider" dari SessionLoadingView → LoadingView (cabang loading bootstrap
  di luar provider). Perbaikan: ThemeProvider dipindah ke posisi PALING LUAR
  RootLayout (membungkus SafeAreaProvider+AuthProvider+RootWithGateway+gateway;
  StatusBar ikut tema via prop, tidak memakai useTheme) dan `useTheme` kini
  TIDAK melempar — di luar provider mengembalikan palet terang default.
  Audit pohon: semua pemakai useTheme (login, 5 tab+layout, scan-qr, AppBar,
  EmptyView/ErrorView/LoadingView/OfflineBanner/SessionStateViews) kini di
  bawah provider; tidak ada pemakaian di screenOptions/header kustom.
- **13.5a-fix3 — tiga bug uji HP (tema gelap):**
  1. **Safe area atas:** semua layar non-dev kini memakai SafeAreaView
     edges=['top'] — Beranda, Riwayat, Profil, Notifikasi, Scan QR (3 cabang),
     detail, login (wrap KeyboardAvoidingView), pengajuan baru (kedua fase),
     sukses. Konten mulai di bawah status bar; tab bar bawah tidak digeser.
  2. **AppBar tidak dirender:** penyebab — komponen AppBar dibuat di 13.5a
     tetapi BELUM PERNAH dipasang di layar tab manapun (import dihapus saat
     Beranda restyle; Riwayat/Profil tidak pernah memanggilnya). Sekarang
     terpasang di Beranda ("Beranda"), Riwayat ("Riwayat"), Profil ("Profil");
     judul besar duplikat dihapus dari layar (teks pendukung tetap).
  3. **Riwayat tetap terang:** `styles` modul-level statis dibuat sekali dari
     palet lama → tidak dihitung ulang saat tema berganti. Perbaikan pola
     `makeStyles(colors)` + hook di layar & sub-komponen. **Audit semua
     layar non-dev:** pengajuan/index, [id], baru, sukses, profil, notifikasi,
     scan-qr, login, AppBar, EmptyView/ErrorView/LoadingView/OfflineBanner/
     SessionStateViews — pola statis ditemukan di pengajuan/index (statis penuh)
     dan AppBar (statis layout); keduanya dikonversi; sisanya sudah makeStyles.
     Gaya kini dihitung ulang saat tema berganti tanpa restart.
  4. **StatusBar ikut pilihan:** komponen `ThemedStatusBar` (di dalam
     ThemeProvider) — ikon `light` saat gelap, `dark` saat terang, berdasarkan
     mode pilihan bukan hanya sistem.
- **Bukti:** AppBar dipakai di 3 layar tab (grep); tidak ada
  `const styles = StyleSheet.create` statis di layar non-dev (grep: hanya
  makeStyles); lint 0/0; tsc 0; export 0.
- **Verifikasi agent:** `tsc --noEmit` exit 0; `expo lint` exit 0 (0 error,
  0 warning); `expo export --platform android` exit 0. TANPA paket baru,
  TANPA modul native baru, tanpa mengubah app.json/app.config.js/eas.json.


## 13.5-fix Perbaikan tata letak dari uji HP (dev build) — BELUM DIUJI DI HP

1. **Tab bar menabrak navigasi sistem:** tinggi & paddingBottom tab bar kini
   memakai `useSafeAreaInsets().bottom` (navigasi 3 tombol ~48px, gestur ~16px);
   slot FAB juga memakai inset sehingga tombol + tidak tertimpa tombol Home.
2. **Konten tertutup tab bar:** `paddingBottom` dinamis (≈100 + inset bawah) pada
   ScrollView/FlatList Beranda, Riwayat, Cari, Profil; detail memakai inset bawah.
3. **Kartu atas detail terpotong:** ID dokumen `numberOfLines={1}`
   `ellipsizeMode="middle"` + `flexShrink:1` pada ID dan `flexShrink:0` +
   `flexWrap` pada baris judul; lencana status tidak lagi terdorong keluar.
4. **Tombol refresh dihapus** dari detail (ikon header + tombol "Perbarui Status");
   refresh kini HANYA tarik-ke-bawah (RefreshControl, tetap ada di detail,
   Riwayat, Cari, Beranda, Profil). `load('refresh')` + refresh otomatis saat push
   tetap berjalan.
5. **StatusBar:** ikut pilihan tema (light saat gelap, dark saat terang).

**Catatan penting (temuan saat commit):** working tree sudah memuat pekerjaan UI
13.5b/13.5c yang BELUM di-commit (file baru `cari.tsx` & `fab.tsx`, penulisan
ulang `documentStatus.ts` 4 label, wizard + stepper + AppBar di `baru.tsx`,
detail, profil, sukses, `_layout.tsx`). Perbaikan 13.5-fix di atas menyatu di
file yang sama sehingga ikut ter-commit bersama. Perubahan `frontend/` di working
tree TIDAK di-commit (di luar lingkup mobile).


## 13.5-fix2 Perbaikan temuan audit (hapus konten karangan, satu sumber data, tema 3 arah) — BELUM DIUJI DI HP

Batasan dijalankan: tanpa paket baru, tanpa modul native baru, tanpa mengubah
`mobile/src/api/`, `auth/`, `notifications/`, `utils/pengajuanFormLogic.ts`,
`constants/`, `app.json`/`app.config.js`/`eas.json`.

1. **Konten karangan dihapus** (Beranda): chip "Layanan buka/tutup" + konstanta
   `OPEN_H`/`CLOSE_H`, bagian "Persiapan Akun" (onboarding), bagian "Layanan
   Akademik"/"Jam operasional", baris "Antrian … estimasi 1–2 hari kerja",
   tombol "Hubungi admin akademik" + modal kontaknya ("Jam Kerja"). Profil:
   baris "Keamanan akun" + modal keamanannya. Kode mati terkait (const, useMemo,
   tipe modal, fungsi, dan gaya) ikut dihapus; TIDAK diganti teks karangan baru.
2. **Satu sumber data bersama** `mobile/src/data/myDocumentsStore.tsx`
   (`MyDocumentsProvider` + `useMyDocuments`). Beranda dan Cari memakai daftar
   PENUH `listMyDocuments()` tanpa parameter yang sama; permintaan dikoleskan
   (satu unduhan untuk kedua tab). Muat ulang HANYA saat: tarik-ke-bawah, event
   push (`subscribePengajuanRefresh`), pengajuan baru terkirim (`invalidate`
   dipanggil dari layar sukses), atau data lebih tua dari 60 detik saat fokus
   (`ensureFresh`) — bukan tiap fokus. `requestSeq` + `mountedRef`/`inFlightRef`
   dipertahankan; `loading`/`error`/kosong tetap ditangani. Statistik Beranda
   tetap dihitung dari daftar penuh (Total; Menunggu = PENDING_VERIFIKASI +
   PENDING_TTD; Selesai; Ditolak). Riwayat (`pengajuan/index.tsx`) tetap
   berpaginasi dan tidak memakai modul ini. Cache dikosongkan saat sesi berakhir
   dengan mekanisme React yang ada: `src/app/_layout.tsx` membungkus
   `MyDocumentsProvider` dengan `key={status}` auth (`AuthScopedProviders`),
   sehingga provider remount saat `resetToGuest` — tanpa menyentuh `src/auth/`
   dan tanpa `setState` di efek.
3. **testID dipulihkan** di elemen setara Beranda: `buka-scan-qr` (Pindai QR)
   dan `lihat-semua-pengajuan` (Lihat semua).
4. **Tinjau & Ubah**: tombol "Ubah" pada blok Isian (`testID=ubah-isian`,
   `GO_TO_STEP STEP_ISIAN`) dan Lampiran (`testID=ubah-lampiran`, `GO_TO_STEP
   STEP_LAMPIRAN`). Isian dan lampiran tetap utuh saat kembali (state reducer &
   `files` tidak dibuang). Stepper 4 langkah (Jenis, Detail, Lampiran, Tinjau)
   diterima; bila jenis sudah dipilih dari parameter Beranda, mulai di langkah 2
   (`SELECT_TYPE` → fase form, langkah isian) dan indikator konsisten. Impor
   `LAST_STEP` yang menganggur dihapus.
5. **Tema 3 arah** di Profil: Terang / Gelap / Ikuti sistem (`testID=tema-light`,
   `tema-dark`, `tema-system`) memakai `setThemeMode` baru di `ThemeProvider`
   (mode 'system' tersimpan ke SecureStore seperti sebelumnya). Tombol tema di
   AppBar tetap beralih terang/gelap.
6. **fab.tsx dihapus** (placeholder `return null`). Rute `/fab` hilang sehingga
   tidak bisa dibuka lewat deep link; tombol `+` (`testID=bottom-nav-fab`)
   dibuat sebagai overlay di `(tabs)/_layout.tsx` (tanpa rute tiruan), rute lain
   tidak berubah.
7. **Catatan statistik:** angka Beranda/Menunggu/Selesai/Ditolak dihitung dari
   daftar TAK berpaginasi — sama dengan sumber dashboard web. Endpoint ringkasan
   khusus (counts paginasi server) adalah SARAN PENGEMBANGAN, belum ada.

**Bukti agent:** `npx tsc --noEmit` exit 0; `npx expo lint` exit 0 (0 error,
0 warning); `npx expo export --platform android` exit 0.

**Skenario uji HP (BELUM DIUJI):**
- Beranda: pindah tab Beranda↔Cari↔beranda TIDAK mengunduh ulang (tak ada
  loading berulang); tarik-ke-bawah mengunduh ulang.
- Cari: daftar sama dengan Beranda; filter/query tetap berfungsi; kosong & error
  tetap tampil.
- Tinjau: sentuh "Ubah" pada Isian → data tetap; "Ubah" pada Lampiran → berkas
  tetap; indikator langkah konsisten.
- Profil: pilih Terang/Gelap/Ikuti sistem; tutup-buka app, pilihan tersimpan;
  tombol tema AppBar tetap ganti terang/gelap.
- Logout lalu login lagi: daftar dimuat ulang dari nol (cache kosong), tidak ada
  data sesi lama.
- Deep link `/fab` tidak membuka layar apa pun (rute tidak ada).


## 13.5-fix2b Pembersihan cache tanpa remount navigator/gateway — BELUM DIUJI DI HP

Masalah: `key={status}` pada `MyDocumentsProvider` me-remount seluruh anaknya
(RootNavigator + NotificationGateway). NotificationGateway menyimpan
`pendingLink` dan penjaga duplikat `request.identifier` untuk ketukan notifikasi
cold start, sehingga remount berisiko kehilangan/memproses ulang ketukan.

Perbaikan:
1. `key={status}` + pembungkus `AuthScopedProviders` DIHAPUS dari
   `src/app/_layout.tsx`. Tidak ada remount navigator/gateway/ThemeProvider/
   AuthProvider saat status auth berubah. Pohon akhir:
   `ThemeProvider > SafeAreaProvider > AuthProvider > (RootWithGateway
   [RootNavigator+NotificationGateway] , AuthCacheReset)`; fence grep `key=`
   hanya menyisakan key DAFTAR (list) di layar, bukan pembungkus provider.
2. `src/data/myDocumentsStore.tsx` kini PENYIMPAN EKSTERNAL: state modul +
   `useSyncExternalStore`, bukan lagi React Context. API: `useMyDocuments()`
   (documents/hasLoaded/loading/refreshing/error/refresh/ensureFresh/invalidate)
   dan `clear()`. Komponen `<AuthCacheReset />` (tanpa UI, di dalam AuthProvider)
   memantau `status`+`user.id`: memanggil `clear()` saat status menjadi
   `unauthenticated` (logout/sesi berakhir) atau saat `user.id` berganti akun.
   Tidak memakai `setState` di efek (`react-hooks/set-state-in-effect` tetap
   0 warning). Hasil muat yang tiba sesudah `clear()` dibuang lewat `epoch` +
   `requestSeq` (`clear()` menaikkan keduanya; permintaan terbang tak mengisi
   cache). Transisi pertama (render awal) tidak mengosongkan cache.
3. Perilaku 13.5-fix2 dipertahankan: satu unduhan untuk Beranda+Cari; muat ulang
   hanya tarik-ke-bawah, event push, setelah kirim (`invalidate`), atau >60 detik
   saat fokus; Riwayat tetap paginasi.

**Bukti agent:** `npx tsc --noEmit` exit 0; `npx expo lint` exit 0 (0 error,
0 warning); `npx expo export --platform android` exit 0; grep `key=` hanya
key daftar; grep `MyDocumentsProvider`/`AuthScopedProviders` = NONE.

**Skenario uji HP (BELUM DIUJI):** logout/login tanpa kehilangan ketukan
notifikasi cold start; akun berbeda tidak menampilkan daftar akun lama; pindah
Beranda↔Cari tidak mengunduh ulang.


## 13.5-fix3 Perbaikan tata letak & sisa kekurangan uji HP — BELUM DIUJI DI HP

1. **Wizard gelap (`pengajuan/baru.tsx`):** akar `SafeAreaView` diberi
   `backgroundColor: colors.background` (sebelumnya `flex:1` polos → area status
   bar terang), `ScrollView` diberi `style={styles.scroll}` (flex:1 +
   `colors.background`) agar celah antara konten dan footer tidak terang. Susunan
   tetap: appBar → step indicator → `KeyboardAvoidingView`(flex:1) berisi
   ScrollView + footer. Footer memakai `paddingBottom: max(insets.bottom,12)`
   via `useSafeAreaInsets` agar tidak menabrak navigasi sistem saat tab bar
   disembunyikan; `KeyboardAvoidingView` lama dipertahankan. `sukses.tsx` sudah
   berakar `colors.background` (edges top+bottom) — tidak diubah.
2. **Chrome disembunyikan di wizard:** `(tabs)/_layout.tsx` memakai `usePathname`:
   `hideChrome = pathname === '/pengajuan/baru' || '/pengajuan/sukses'` →
   `tabBarStyle` `display:'none'` dan tombol `+` (`bottom-nav-fab`) tidak
   dirender. Rute, testID, guard, dan perilaku tombol Kembali tidak diubah.
3. **Profil tema:** pilihan 3 tombol diganti SATU `Switch` "Tema gelap"
   (`value={isDark}` dari tema efektif termasuk mode sistem,
   `onValueChange={toggleLightDark}`). `THEME_OPTIONS`, `mode`/`setThemeMode`,
   dan gaya `themeSegment`/`themeOption*` dihapus. `ThemeProvider` tetap
   mendukung mode `'system'` (tema awal mengikuti sistem sampai saklar dipakai).
   Catatan: `git show 399252b^` menunjukkan `Switch` lama TANPA testID; karena
   tidak ada testID lama untuk dipulihkan, dipakai `testID="tema-gelap"`.
4. **AppBar:** titik merah lonceng dihapus (tidak ada endpoint unread); `styles.dot`
   dihapus. `testID="appbar-notifikasi"` tetap.
5. **Profil item bantuan (hasil audit onPress):** "Lihat profil lengkap"
   `profil.tsx:155` → `setActiveModal('profile')` menampilkan modal data user
   nyata (nama/email/peran/ID); "Pusat bantuan" `:213` →
   `setActiveModal('faq')` menampilkan modal FAQ statis; "Tentang aplikasi"
   `:228` → `setActiveModal('about')` menampilkan versi; "Notifikasi" `:194` →
   `router.push('/notifikasi')`. Tidak ada yang toast/no-op, jadi tidak ada yang
   dihapus.
6. **Audit tema gelap layar non-dev:** hanya `baru.tsx` yang akarnya belum
   berwarna (diperbaiki). `login`, `index`, `cari`, `pengajuan/index`,
   `pengajuan/[id]`, `notifikasi`, `scan-qr`, `profil`, `sukses`,
   `(tabs)/_layout` (sceneStyle) sudah memakai `colors.background`. Warna heks
   statis hanya di `app/dev.tsx` + `components/LogView.tsx` (dev, dikecualikan).
7. **Pesan merah Profil:** "Tidak dapat terhubung ke server. Periksa koneksi
   Anda." berasal dari `NETWORK_ERROR_MESSAGE` (`src/utils/apiError.ts:4`) lewat
   `mapApiError(err)` di `profil.tsx:92` (catch `handleRefresh` saat
   `refreshUser()` gagal jaringan). Pesan TIDAK hilang otomatis saat koneksi
   pulih; hanya bersih saat refresh berikutnya berhasil (`:82`) atau saat
   `isServerRejection`. Dipertahankan (bukan bug jelas) dan dilaporkan.

**Bukti agent:** `npx tsc --noEmit` exit 0; `npx expo lint` exit 0 (0 error,
0 warning); `npx expo export --platform android` exit 0.

**Skenario uji HP (BELUM DIUJI):** tema gelap di wizard tanpa pita terang di
atas/bawah; tab bar + tombol + hilang saat wizard/sukses; footer tidak menabrak
navigasi & keyboard; tombol Kembali sistem/panah kembali normal (tanpa loop);
saklar "Tema gelap" mencerminkan sistem lalu menyimpan pilihan; lonceng tanpa
titik merah.


## 13.5-fix4 Hapus klaim karangan di modal profil — BELUM DIUJI DI HP

1. **FAQ Profil ditulis ulang** hanya dari alur yang ada di aplikasi:
   (a) alur: Mahasiswa mengajukan → BAAK memverifikasi → Kaprodi menandatangani
   → status Selesai, PDF dapat diunduh/dibagikan; (b) status: Menunggu
   verifikasi, Menunggu tanda tangan, Selesai, Ditolak (alasan tampil di
   detail); (c) keaslian: pindai QR pada PDF lewat menu Pindai QR atau masukkan
   kode manual, hasil per field dari server; (d) notifikasi memberi tahu
   perubahan status, buka dari ketukan notifikasi. Klaim "Rata-rata proses 1–2
   hari kerja…" dihapus; tanpa nomor telepon/email/jam/estimasi dan tanpa kata
   "rata-rata"/"biasanya".
2. **Modal profil** kini menampilkan field: **Nama Lengkap, Email, Peran Akun,
   User ID**. Label "Email Kampus" diganti "Email". Tidak menampilkan NIM atau
   program studi (keputusan lama).
3. **Grep klaim** di `mobile/src` (kecuali `app/dev.tsx`, `components/LogView.tsx`)
   untuk hari kerja/jam/WIB/estimasi/rata-rata/hubungi/admin/WhatsApp/telepon/
   antrian/Layanan. Temuan yang diubah: FAQ profil (di atas) dan teks
   `pengajuan/sukses.tsx` "masuk ke dalam antrian admin akademik BAAK" →
   "akan diverifikasi oleh BAAK". Sisa temuan = label/teknis yang benar dan
   dipertahankan: `No. WhatsApp` (field data pemohon di `baru.tsx`/`[id].tsx`/
   `constants/applicationForm.ts`), pesan error "Tidak dapat menghubungi server
   verifikasi." (`api/verifyPublic.ts`), "X jam lalu" (waktu relatif
   `utils/documentStatus.ts`), dan komentar kode "antrian" di
   `notifications/notificationGateway.tsx`.

**Bukti agent:** `npx tsc --noEmit` exit 0; `npx expo lint` exit 0 (0 error,
0 warning); `npx expo export --platform android` exit 0.

**Skenario uji HP (BELUM DIUJI):** buka Pusat bantuan di Profil → 4 pertanyaan
baru tampil tanpa angka waktu/kontak; modal Profil Lengkap menampilkan Nama
Lengkap, Email, Peran Akun, User ID.

### Tambahan 13.5-fix4 (revisi isi modal profil) — BELUM DIUJI DI HP

a. FAQ keaslian: "Buka menu Pindai QR di aplikasi, arahkan kamera ke QR pada
   PDF, atau pilih gambar QR / masukkan kode secara manual. Hasil verifikasi per
   field berasal dari server." Tidak menyebut posisi QR ("pojok kanan bawah")
   dan tidak menyarankan kamera bawaan/aplikasi lain.
b. FAQ penolakan: "Periksa alasan penolakan di detail permohonan, perbaiki data
   atau berkas, lalu buat pengajuan baru." Frasa menjanjikan "berkas yang
   diminta" dibuang.
c. Subjudul "Lihat profil lengkap": "Data pribadi & kontak" → "Nama, email, dan
   peran akun".
d. Label "Email Kampus" → "Email" (sudah di fix4 utama). Baris **User ID**
   dihapus dari modal (ID internal tidak ditampilkan). Field modal profil kini:
   **Nama Lengkap, Email, Peran Akun**. Gaya `infoValueMono` ikut dihapus.
e. Modal "Tentang" kini lengkap: judul **"VeriDoc Mahasiswa"** (sesuai
   `app.json` name), **"Versi {expoConfig.version}"** (1.0.0, tidak dikarang),
   dan "Aplikasi pengajuan surat akademik dan verifikasi keaslian dokumen dengan
   QR Code." Klaim "VeriDoc V2", deskripsi panjang "Sistem Informasi Manajemen…",
   dan "Dikembangkan untuk Program Studi RPL STMIK IKMI Cirebon" dihapus karena
   tidak berasal dari kode.
f. UTF-8: `grep -rn "â\|Ã" mobile/src` → KOSONG; `file` melaporkan
   `profil.tsx: JavaScript source, Unicode text, UTF-8 text`.

**Bukti agent:** `npx tsc --noEmit` exit 0; `npx expo lint` exit 0 (0 error,
0 warning); `npx expo export --platform android` exit 0.

## 13.5-fix5 Hapus janji kecepatan/hasil di teks UI — BELUM DIUJI DI HP

- `(tabs)/index.tsx`: "Tuliskan instansi tujuan dan keperluan secara jelas agar
  berkas cepat diverifikasi." → "Tuliskan instansi tujuan dan keperluan secara
  jelas."
- `(tabs)/pengajuan/baru.tsx`: "Berikan informasi yang jelas agar cepat
  diproses." → "Berikan informasi yang jelas."
- Grep `mobile/src` (kecuali dev.tsx/LogView.tsx) untuk cepat/segera/otomatis/
  pasti/langsung/instan: dua di atas diubah. Sisa dipertahankan karena benar
  atau label teknis: "Tindakan Cepat" (judul seksi), "didorong otomatis"/"terdaftar
  otomatis"/"diambil otomatis" (perilaku nyata), "Pastikan…" (perintah, bukan
  janji), "tidak dapat dipastikan" (error), "otomatis dialihkan" (guard),
  "koma otomatis diubah" (normalisasi).

**Bukti agent:** `npx tsc --noEmit` exit 0; `npx expo lint` exit 0 (0 error,
0 warning); `npx expo export --platform android` exit 0.

## 13.7 Alamat server dapat diatur di aplikasi — Lulus (dilakukan oleh pengguna, APK preview, 29 Nov 2026)

- **Tujuan:** alamat backend dapat diganti di aplikasi tanpa build ulang
  (bawaan tetap dari `EXPO_PUBLIC_API_URL`); mendukung cadangan `adb reverse`.
- **Baru:** `src/api/config.ts` (resolver dinamis: `BUILD_DEFAULT_API_URL`,
  `normalizeApiUrl`, `loadApiUrl` single-flight, `saveApiUrl`, `resetApiUrl`,
  `getApiBaseUrl`, `getApiUrlSource`, `isLocalApiUrl`, `testApiConnection`),
  `src/components/ServerSettingsSheet.tsx`, `src/components/ServerSettingsLink.tsx`.
- **Diubah:** `api/client.ts` (request interceptor async `await loadApiUrl()`
  → `config.baseURL`; refresh pakai `getApiBaseUrl()`), `api/verifyPublic.ts`
  (request interceptor serupa), `app/(auth)/login.tsx` (tautan + status
  konfigurasi dinamis), `components/SessionStateViews.tsx` (tautan), `app/dev.tsx`
  (pakai resolver). `auth/` dan `constants/` TIDAK disentuh.
- **Perilaku:** Simpan/Reset **menghapus token** (`clearTokens` dari
  `auth/tokenStorage`, hanya dipanggil) lalu `retryBootstrap()` → kembali ke
  login. `http` hanya untuk localhost/IP privat; `https` host mana pun. Tes
  koneksi `GET {base}/health` timeout 8 dtk tanpa Authorization.
- **Bukti agent:** `npx tsc --noEmit` exit 0; `npx expo lint` exit 0 (0 error,
  0 warning); `npx expo export --platform android` exit 0. Harness murni
  `normalizeApiUrl` (di /tmp, tidak di-commit): `10.148.54.198:3001` →
  `http://10.148.54.198:3001/api`; `http://10.1.2.3:3001/api/` →
  `http://10.1.2.3:3001/api`; `localhost:3001` → `http://localhost:3001/api`;
  `abc def` → tolak (karakter tidak valid); `ftp://x` → tolak (hanya http/https);
  `http://8.8.8.8` → tolak (http non-lokal); `https://example.com` →
  `https://example.com/api`; `` dan `http://` → tolak.

### Skenario uji HP 13.7 — Lulus (dilakukan oleh pengguna, APK preview, 29 Nov 2026)

1. **Lulus** — Login → tautan "Pengaturan server" tampil di layar login.
2. **Lulus** — Alamat `10.148.54.198:3001`: pratinjau normalisasi tampil, Tes
   koneksi, Simpan, login sukses; alamat tetap setelah tutup paksa (force close).
3. **Lulus** — Ubah alamat dari layar "Sesi tidak dapat dimuat", lalu kembali
   ke login.
4. **Lulus** — `abc def` / `ftp://x` / `http://8.8.8.8` ditolak;
   `https://example.com` diterima.
5. **Lulus** — Cadangan kabel USB: `adb reverse tcp:3001 tcp:3001` dengan alamat
   `http://localhost:3001/api`.
6. **Lulus** — "Kembalikan ke bawaan" kembali ke alamat build.

Catatan: string `http://10.1.2.3:3001/api` yang muncul di bundle adalah **teks
contoh pada pesan error "Alamat tidak valid"**, bukan alamat sungguhan;
diperiksa dari bundle APK (bukan oleh agent).

## 13.8 Netral penandatangan + urutan resolver refresh — BELUM DIUJI DI HP

> Revisi (tambahan 13.8): judul langkah timeline dibuat paling netral
> ("Ditandatangani", catatan "Menunggu tanda tangan digital"). `api/auth.ts`
> (tipe role `'kaprodi'`) dan `ROLE_LABELS.kaprodi` di `profil.tsx` TIDAK diubah
> — itu nama peran akun, bukan teks penandatangan surat. Komentar kode dibiarkan.

- **Tujuan:** aplikasi tidak menyebut jabatan penandatangan yang bisa salah
  (SKL akan ditandatangani pejabat lain, bukan Kaprodi).
- **Diperiksa:** `api/client.ts` `refreshAccessToken` sudah `await loadApiUrl()`
  (baris 102) SEBELUM `${getApiBaseUrl()}/auth/refresh` (baris 104) — tidak
  perlu diperbaiki.
- **Perubahan teks (tampil ke pengguna):**
  - `app/(tabs)/index.tsx`: "...lalu Kaprodi menandatangani..." →
    "...lalu pejabat berwenang menandatangani...".
  - `app/(tabs)/notifikasi.tsx`: 3 baris bantuan → "menunggu tanda tangan
    pejabat berwenang", "ditandatangani pejabat berwenang", "ditolak (oleh BAAK
    atau pejabat berwenang)".
  - `app/(tabs)/profil.tsx`: FAQ → "BAAK memverifikasi, lalu pejabat berwenang
    menandatangani.".
  - `utils/documentStatus.ts`: judul langkah timeline "Ditandatangani Kaprodi" →
    "Ditandatangani" (5 tempat), catatan "Menunggu tanda tangan digital".
- **Tes judul timeline:** harness lokal `.expo/headless2/test_doc_status.cjs`
  (gitignored, tidak di-commit) mencocokkan string
  `...|Ditandatangani Kaprodi|...` — sudah disesuaikan ke `...|Ditandatangani|...`,
  hasil ulang: **34 lulus, 0 gagal**.
- **Tidak diubah:** status internal `PENDING_TTD`, kunci data, role union
  `'kaprodi'` (`api/auth.ts`), label peran `ROLE_LABELS.kaprodi` (nama peran,
  bukan klaim penandatangan), komentar contoh di `utils/securityProof.ts`.
- **Bukti agent:** harness murni (/tmp, tak di-commit): URL manual tersimpan
  `10.1.2.3:3001` + panggilan pertama = refresh → `getApiBaseUrl()` =
  `http://10.1.2.3:3001/api` (LULUS; bukan alamat build). `npx tsc --noEmit`
  exit 0; `npx expo lint` exit 0 (0 error/0 warning);
  `npx expo export --platform android` exit 0.

### Skenario uji HP 13.8 (dilakukan pengguna)

1. Buka tinjauan permohonan → timeline menampilkan "Ditandatangani" (bukan
   jabatan) di semua status (menunggu/selesai/ditolak).
2. Bantuan notifikasi & FAQ Profil menyebut "pejabat berwenang".
3. Simpan alamat manual, tutup app, buka lagi (masih login) → request refresh
   pertama memakai alamat manual (bukan alamat build) dan sesi tetap jalan.

## 13.10 Poles UI dari bukti E2E (memuat/kosong, safe area, gerbang font) — BELUM DIUJI DI HP, belum ada build

Tanpa build APK dan tanpa uji perangkat. Semua bukti di bawah hanya dari
kompilasi/ekspor dan harness murni.

- **Beranda memuat vs kosong vs gagal:** fungsi murni baru
  `src/utils/homeListState.ts` (`deriveHomeListState` → `loading | error |
  empty | list`). `app/(tabs)/index.tsx` kini: placeholder kartu abu-abu statis
  (tanpa animasi) saat `loading`; banner "Gagal memuat" + tombol "Coba lagi"
  (`refresh`) saat `error`; empty card hanya saat `empty`; angka statistik
  "–" selama `!hasLoaded`. Kegagalan muat **ulang** setelah pernah berhasil
  tetap menampilkan list (bukan error). Aturan cache (tarik-ke-bawah, push,
  setelah kirim, >60 detik) TIDAK berubah.
- **Muat ulang setelah `clear()`:** saat Beranda fokus dan keadaan belum
  `hasLoaded`, tidak memuat, dan tidak ada error → `ensureFresh()` dipanggil;
  dibatasi maks 2 percobaan per siklus dan **tidak** mencoba ulang saat error
  (anti-loop). `myDocumentsStore` tidak diubah.
- **Safe area:** `app/_layout.tsx` memakai
  `<SafeAreaProvider initialMetrics={initialWindowMetrics}>`.
- **Gerbang font:** `app/_layout.tsx` memakai `useFonts({ ...Ionicons.font })`
  + `SplashScreen.preventAutoHideAsync()/hideAsync()`. Bila `useFonts`
  mengembalikan error → tetap render; batas tunggu 3 detik → tetap render.
  Urutan provider, bootstrap sesi, dan pendaftaran notifikasi tidak diubah.
- **Tepi bawah:** `components/SessionStateViews.tsx` memberi
  `paddingBottom: Math.max(insets.bottom, spacing.lg)`; `app/(auth)/login.tsx`
  padding bawah `48 + insets.bottom`; `components/AppBar.tsx` `height:56` →
  `minHeight:56`. `ServerSettingsSheet` tidak disentuh.

### Bukti (mentah, dijalankan dari `mobile/`)

- `npx tsc --noEmit` → exit 0 (`TypeScript: No errors found`).
- `npx expo lint` → exit 0 (0 error, 0 warning).
- `npx expo export --platform android` → exit 0 (`Exported: dist`).
- Harness murni `.expo/headless2/test_home_state.ts` (gitignored, tidak
  di-commit) → `HASIL 13.10: 8 lulus, 0 gagal` untuk kasus: awal tanpa muat,
  sedang memuat, error awal, error setelah `hasLoaded` (0 dan >0 dokumen),
  kosong, ada data, ada data saat refresh.

### Isu terbuka

- **Belum diuji di perangkat.** Tidak ada bukti visual/fungsional dari HP atau
  emulator untuk 13.10; semua status tetap "BELUM DIUJI DI HP, belum ada build".
