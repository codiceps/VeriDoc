# Verifikasi Sprint 11 — Task 11.1 Form Pengajuan Surat (Mobile)

Status: **implementasi selesai & lolos pemeriksaan otomatis; uji HP dilakukan
oleh pengguna (lihat bagian 11.1.10).** Pengajuan uji dibuat oleh pengguna dari
HP (Expo Go), bukan dari harness/skrip.

## 11.1.1 Temuan pembacaan kode (Langkah 1)

- Endpoint: `POST /api/applications`, middleware berurutan `authenticate` →
  `authorize('mahasiswa')` → `upload.array('syarat')` → `validateJenisSurat` →
  `validateDataFields` → `applicationController.create`
  (`backend/src/routes/application.js`).
- **Unggahan file ADA**: field form-data `syarat` (berulang), mimetype
  `application/pdf` | `image/jpeg` | `image/png`, maksimal 5 MB per berkas
  (`backend/src/config/multer.js`). `MulterError LIMIT_FILE_SIZE` dipetakan ke
  **413** "Ukuran file melebihi batas maksimum 5MB" (`errorHandler.js`).
- `data_fields` dikirim sebagai **string JSON**; string divalidasi dan disanitasi
  `sanitize-html` (semua tag dibuang).
- Skema field backend `FIELD_SCHEMAS` (`applicationValidator.js`):
  - `surat_aktif_kuliah`: nama_lengkap, nim, program_studi, semester,
    tahun_akademik, tujuan — semua wajib (string).
  - `skl`: nama_lengkap, nim, program_studi, tanggal_lulus (wajib),
    ipk (wajib), no_ijazah (opsional), tujuan (opsional).
    **Semester BUKAN field skl** — berbeda dari dugaan awal, dan form mobile
    mengikuti backend/web.
- **Temuan B (metadata opsional):** `instansi`, `contact`, `notes` adalah input
  nyata di form web (`CreateApplication.jsx` baris 447–483: "Ditujukan kepada /
  Instansi Penerima", "Nomor WhatsApp Aktif", "Catatan Tambahan"), dikirim di
  dalam `data_fields` bila terisi (baris 173–175), tampil di langkah tinjau web
  (baris 598–614) dan di dashboard BAAK via render generik
  `Object.entries(data_fields)` (DashboardBAAK.jsx baris 984–985). Di PDF,
  `signingService.js` merender SEMUA key `data_fields` kecuali `uploaded_files`
  (`keys = Object.keys(dataFields).sort()`), jadi metadata ini juga masuk PDF
  dengan label otomatis dari nama key. Karena itu ketiganya DISERTAKAN di mobile
  sebagai field opsional (paritas penuh dengan web).
- **Temuan C (IPK):** validator backend memperlakukan `ipk` sebagai **string
  biasa** — `ipk: { type: 'string', required: true }` — TANPA pemeriksaan
  rentang/format. Format di PDF memakai nilai apa adanya. Aturan klien:
  koma dinormalisasi ke titik (`3,75` → `3.75`, sebelum kirim), lalu divalidasi
  `0.00–4.00` maksimal 2 desimal. Aturan ini LEBIH KETAT dari server, tidak
  pernah lebih longgar; contoh format ditampilkan sebagai hint di bawah kolom.
- Identitas: web pra-isi `nama_lengkap` dari `user.name` dan masih bisa diedit;
  NIM & program studi diisi manual. Mobile mengikuti perilaku yang sama.

## 11.1.2 Struktur rute baru (Koreksi A)

- `mobile/src/app/(tabs)/pengajuan.tsx` (PlaceholderScreen) **dihapus**,
  diganti folder `pengajuan/`:
  - `pengajuan/_layout.tsx` — Stack tanpa header: `index` + `baru`.
  - `pengajuan/index.tsx` — landing: EmptyView "Belum ada pengajuan" + tombol
    "Buat pengajuan baru" → `/pengajuan/baru`. Menjadi daftar pengajuan di
    Task 11.2.
  - `pengajuan/baru.tsx` — form multi-langkah: jenis surat → isian → lampiran →
    tinjau & kirim → layar sukses.
- Dampak URL/deep link: rute lama `/pengajuan` tetap valid (sekarang landing),
  rute baru `/pengajuan/baru`. Guard auth TIDAK berubah: `(tabs)` tetap satu
  child Stack root dengan `Stack.Protected guard={status === 'authenticated'}`,
  jadi deep link ke `/pengajuan` maupun `/pengajuan/baru` saat belum login
  otomatis dialihkan (layar tidak terdaftar di navigator → redirect). Tidak ada
  `redirectTo` baru yang ditambahkan, tidak ada perubahan pada OfflineBanner
  (tetap dirender di `(tabs)/_layout.tsx` di atas seluruh isi tab, termasuk
  stack pengajuan).

## 11.1.3 Pemilihan berkas & pengiriman multipart

- Paket: `expo-document-picker@~58.0.4` (dipasang `npx expo install`, kompatibel
  Expo Go SDK 58). Alasan: input web menerima PDF + JPG/PNG;
  `expo-image-picker` tidak mendukung PDF. `getDocumentAsync` dengan
  `type: ['application/pdf','image/jpeg','image/png']`, `multiple: true`,
  `copyToCacheDirectory: true` (default; file disalin ke cache agar `uri`
  `file://` dapat dibaca saat upload).
- Validasi klien berkas (paritas/ketat): ukuran > 5 MB ditolak sebelum masuk
  daftar; MIME type dipastikan dari `mimeType` DocumentPicker, bila kosong/tak
  dikenal diturunkan dari ekstensi (pdf/jpg/jpeg/png); yang tetap tidak cocok
  ditolak dengan pesan Indonesia. File tanpa ukuran yang bisa dipastikan juga
  ditolak (guard cadangan).
- FormData (Koreksi D): tiap berkas dikirim sebagai
  `{ uri, name, type }` dengan `type` PASTI salah satu mimetype yang diterima
  multer.
- **Content-Type multipart (Koreksi E) — status: BELUM TERBUKTI, menunggu uji
  HP.** Upaya yang dipakai: opsi (1) — header `Content-Type: undefined` pada
  request FormData agar React Native networking membuat
  `multipart/form-data; boundary=...` sendiri. Barulah terbukti setelah berkas
  benar-benar tersimpan di `backend/uploads/` saat uji HP. Bila gagal, urutan
  upaya berikutnya: (2) set `'multipart/form-data'` eksplisit tanpa boundary,
  lalu (3) `fetch` bawaan. Catat hasil nyata di bagian uji HP di bawah.

## 11.1.4 `client.ts` — diff TERPISAH (Koreksi G)

Satu-satunya perubahan `client.ts` (+12 baris, tidak ada baris dihapus):

1. Tipe `RetriableConfig` ditambah properti opsional `_formDataFactory?: () => unknown`.
2. Di interceptor respons 401, SETELAH `config._retry = true`, body dibangun
   ulang: `if (config._formDataFactory) { config.data = config._formDataFactory(); }`.

**Yang TIDAK berubah:** single-flight refresh (`refreshPromise`), dedupe token
(`_authTokenUsed` dibandingkan dengan token saat ini), daftar `NO_REFRESH_PATHS`,
penanganan kegagalan refresh (`isServerRejection` → clearTokens + session
expired), dan debug logger. Request JSON biasa tidak memakai factory dan
berperilaku persis seperti sebelumnya.

## 11.1.5 Kegagalan pengiriman (Koreksi F)

- Cek `NetInfo.fetch()` sebelum kirim: offline sejak awal → pesan
  "Tidak ada koneksi internet. Pengajuan belum dikirim, coba lagi nanti.",
  isian dipertahankan, boleh dicoba lagi (request belum pernah terkirim).
- Tanpa respons HTTP (timeout/jaringan putus SETELAH request terkirim) →
  **tidak ada kirim ulang otomatis** (backend tidak punya idempotensi, risiko
  pengajuan ganda). Pesan: "Status pengiriman tidak pasti. Periksa daftar
  pengajuan sebelum mengirim ulang." Isian tetap dipertahankan; pengguna
  diarahkan cek daftar (fitur daftar tersedia di Task 11.2).
- 400 dari server: array `errors` dipetakan ke field terkait (format
  "Field <nama> wajib diisi ..."), sisanya jadi pesan umum; layar kembali ke
  langkah isian.
- 413 dari server: kembali ke langkah lampiran dengan pesan batas 5 MB.

## 11.1.6 Back Android & keyboard (Koreksi H)

- `BackHandler`: di dalam form, back = mundur satu langkah; dari langkah 1
  dengan isian terisi (ada nilai selain pra-isi nama profil, atau ada lampiran)
  → konfirmasi "Buang isian?". Di layar sukses, back diteruskan ke sistem
  (kembali ke landing).
- `KeyboardAvoidingView` (behavior `padding` di iOS, `undefined` di Android —
  `android:windowSoftInputMode=adjustResize` bawaan Expo) +
  `keyboardShouldPersistTaps="handled"`, tombol aksi di footer di luar
  ScrollView sehingga tidak tertutup keyboard.

## 11.1.7 Bukti otomatis (mentah)

- `npx tsc --noEmit` (mobile/): keluar tanpa error (exit 0).
- `npx expo lint`: 0 error, 0 warning.
- `npx expo export --platform android`: sukses, bundle android
  `_expo/static/js/android/entry-467af197ad956844f062db7375bb8b5d.hbc (3.5MB)`,
  output `dist/`.
- Cek karakter Mandarin pada 6 file yang dibuat/diubah: **bersih, 0 karakter**.
- Uji headless validasi klien (`node` pada hasil kompilasi
  `src/constants/applicationForm.ts`, tanpa menyentuh backend, tanpa membuat
  pengajuan nyata) — 28 asersi lulus, 0 gagal:
  - Tanggal: `2026-13-45` ditolak; `2025-02-30` ditolak; `2024-02-29`
    (kabisat) diterima; `2025-08-14` diterima; `abc`, `2025-00-10` ditolak.
  - IPK: `3,75` → `3.75`; `3.85`, `4.00` valid; `4.01` ditolak; `3,999`
    (3 desimal) ditolak; `abc` ditolak.
  - Form: skl lengkap tanpa error; skl tanpa `tanggal_lulus` → 1 error;
    tanggal salah → error tanggal; ipk `4,01` ditolak; surat aktif tanpa
    `semester` → error semester (semester wajib untuk jenis ini).
  - Pemetaan error server: `Field semester wajib diisi ...` → field
    `semester`; pesan tak dikenal → pesan umum.
  - Berkas: pdf sah; jpg tanpa MIME → dari ekstensi `image/jpeg`; `virus.exe`
    ditolak (dengan dan tanpa MIME); 6 MB ditolak; 5 MB pas sah.
- `git status` sebelum commit: perubahan hanya di `mobile/`
  (package.json, package-lock.json, client.ts, hapus pengajuan.tsx, folder
  pengajuan/, applications.ts, applicationForm.ts). Tidak ada file di
  `backend/uploads/` atau `backend/keys/` yang masuk staging.

## 11.1.8 Panduan uji HP (dilakukan oleh pengguna, Expo Go)

1. Buka tab Pengajuan → landing tampil + tombol "Buat pengajuan baru".
2. Form: pilih jenis surat (kartu terpilih), Lanjut.
3. Isian: kolom kosong → Lanjut → pesan wajib per field; `tanggal_lulus`
   `2026-13-45` ditolak; IPK `3,75` muncul petunjuk "koma akan dikirim sebagai
   titik: 3.75".
4. Lampiran: pilih PDF dari penyimpanan; file tampil dengan ukuran; pilih file
   >5 MB / .exe → pesan penolakan; hapus file dari daftar.
5. Tinjau: semua isian + lampiran benar → Kirim → dialog konfirmasi.
6. **Upload terkirim**: cek dashboard BAAK web — pengajuan tampil; cek
   `backend/uploads/` ada file baru (ini bukti Content-Type multipart bekerja);
   cek `SELECT data_fields FROM documents ORDER BY created_at DESC LIMIT 1;`
   berisi `uploaded_files`.
7. Offline sejak awal (mode pesawat) → Kirim → pesan offline, isian tetap.
8. (Opsional) matikan server saat kirim → pesan "Status pengiriman tidak
   pasti...".
9. Sukses: ID pengajuan tampil, tombol "Buat pengajuan lain" (form reset) dan
   "Ke Beranda" bekerja.
10. Back Android: dari langkah 2+ mundur langkah; dari langkah 1 dengan isian →
    konfirmasi "Buang isian?"; keyboard tidak menutupi tombol Lanjut/Kirim.
11. Cek git status setelah uji: file baru di `backend/uploads/` TIDAK ikut
    commit.

## 11.1.9 Isu Terbuka

1. Tombol "menuju detail pengajuan" di layar sukses ditunda ke Task 11.2
   (layar detail dibuat di sana) — sesuai keputusan persetujuan rencana.
2. Content-Type multipart opsi (1) belum terbukti sampai berkas tersimpan di
   backend saat uji HP (Koreksi E); fallback (2)/(3) disiapkan.
3. Normalisasi IPK hanya di klien; backend tidak memvalidasi rentang IPK
   (paritas: klien lebih ketat). Perubahan validator backend di luar scope
   Task 11.1.
4. `npm audit` moderate vulnerabilities dari dependency template Expo (isu
   lama, lintas sprint).

## 11.1.10 Uji di perangkat nyata (dilakukan oleh pengguna)

Pengguna menjalankan seluruh panduan §11.1.8 (langkah 1–11) di HP fisik
Android memakai Expo Go dengan berkas contoh.

**Hasil: langkah 1–11 semuanya SESUAI HARAPAN.** Tidak ada output/screenshot
yang disimpan di repo (laporan pengguna, tanpa output buatan).

**Konskuensi untuk isu Content-Type multipart (Koreksi E, §11.1.9 poin 2):**
karena berkas contoh benar-benar tersimpan di `backend/uploads/` dan metadata
`uploaded_files` masuk ke `documents.data_fields`, opsi (1)
`Content-Type: undefined` (React Native networking membuat
`multipart/form-data; boundary=...` sendiri) terbukti bekerja. Opsi fallback
(2) dan (3) TIDAK dipakai.

Tindak lanjut dari uji ini: dua perbaikan diminta pengguna —
(1) jenis surat bukan langkah tersendiri (form menjadi 3 langkah),
(2) pesan tidak ada koneksi yang menempel saat kirim.
Lihat bagian 11.1.11 dan 11.1.12.

## 11.1.11 Perbaikan 1 — jenis surat bukan langkah tersendiri (commit `a170707`)

**Struktur baru (commit `a170707`):**

- Form kini 3 langkah: (1) Isian, (2) Lampiran, (3) Tinjau & Kirim, lalu layar
  sukses sebagai RUTE TERPISAH `/pengajuan/sukses` (`sukses.tsx` baru,
  didaftarkan di `pengajuan/_layout.tsx`).
- Pilihan jenis surat berada di BAGIAN ATAS langkah 1 sebagai dua kartu pilihan
  TANPA nilai bawaan (`state.jenis` awal `null`); kolom isian baru muncul
  setelah jenis dipilih. Deep link `?jenis=` dari Sprint sebelumnya tidak lagi
  dipakai (parameter dihapus karena tidak ada nilai bawaan).
- Logika state dipisah ke `src/utils/pengajuanFormLogic.ts` (reducer + helper
  murni, tanpa import React Native) agar bisa diuji headless:
  - `decideSelectType`: 'apply' | 'confirm' | 'noop'. Ganti jenis dengan field
    khusus jenis lama yang sudah terisi (semester/tahun_akademik untuk surat
    aktif; tanggal_lulus/ipk/no_ijazah untuk SKL) → dialog konfirmasi; setelah
    dikonfirmasi field khusus DIKOSONGKAN, field bersama (nama_lengkap, nim,
    program_studi, tujuan) dan metadata opsional (instansi, contact, notes)
    DIPERTAHANKAN.
  - `decideBack`: langkah >1 → mundur langkah; langkah 1 dengan jenis
    terpilih atau ada isian apa pun → dialog "Buang isian?"; langkah 1 kosong →
    keluar form. Isian kosong berarti SEMUA nilai kosong termasuk pra-isi nama
    profil.
  - Back di layar sukses tidak mungkin kembali ke form: `sukses.tsx` dijangkau
    dengan `router.replace`, sehingga riwayat rute sudah menggantikan form;
    back/gestur dari sukses menuju landing `/pengajuan`.
- Indikator langkah memakai label Isian/Lampiran/Tinjau & Kirim
  ("Langkah N dari 3"); validasi per langkah tidak berubah.

## 11.1.12 Perbaikan 2 — pesan tidak ada koneksi yang menempel saat kirim

**Diagnosis (kutipan kode sebelum perbaikan, dari `baru.tsx` lama):**

```tsx
if (!(err as { response?: unknown }).response) {
  const netNow = await NetInfo.fetch();
  setSubmitError(netNow.isConnected ? UNCERTAIN_DELIVERY_MESSAGE : OFFLINE_SUBMIT_MESSAGE);
  return;
}
```

`submitError` hanya di-reset di awal `handleSubmit` dan tidak pernah
dikosongkan oleh perubahan koneksi, langkah, atau isian; pesan dirender di
footer untuk semua langkah (`{submitError && step !== STEP_TINJAU ? ...}`).
Itu sebabnya pesan menempel sampai kembali ke langkah 1. `OfflineBanner` BUKAN
penyebab: banner memakai `useNetInfo()` dan sudah teruji hilang sendiri saat
koneksi kembali (Sprint 10). OfflineBanner TIDAK diubah.

**Perbaikan (logika di `pengajuanFormLogic.ts`, commit `a170707`):**

1. Dua jenis error kirim terpisah di state (`SubmitError.kind`):
   - `before_send` — gagal sebelum terkirim (offline sejak awal; timeout
     tanpa respons saat perangkat offline). Aman dicoba lagi: ada tombol
     "Coba lagi" (kirim ulang manual) dan "Tutup". Hilang otomatis saat
     `useNetInfo().isConnected === true` (aksi `CONNECTIVITY_CHANGED` hanya
     menghapus `before_send`), saat pindah langkah (`GO_TO_STEP`/`BACK_STEP`),
     saat mengubah isian (`SET_VALUE`), atau menekan kirim lagi.
   - `uncertain` — request sudah terkirim tetapi respons tidak diterima.
     TIDAK hilang sendiri saat koneksi kembali, TIDAK ada tombol "Coba lagi",
     hanya hilang lewat tombol "Tutup" (`DISMISS_SUBMIT_ERROR`) atau
     meninggalkan form. Pesan: "Status pengiriman tidak pasti. Periksa daftar
     pengajuan sebelum mengirim ulang."
2. Error kirim hanya tampil di langkah tempat ia terjadi (langkah Tinjau),
   KECUALI `uncertain` yang menempel di semua langkah sampai ditutup
   (turunan render `currentError`, bukan effect — tanpa setState di effect).
3. Error 400 (validasi server) dan 413 (file terlalu besar) dari server
   dibuat sebagai `uncertain` (respons server PASTI diterima, artinya request
   terkirim) dan dipetakan: 400 → langkah Isian dengan error per field;
   413 → langkah Lampiran.
4. Tidak ada perubahan pada `client.ts`, `AuthContext`, route guard,
   OfflineBanner, backend, maupun Docker.

**Bukti headless (mentah, `node .expo/headless2/test_pengajuan_logic.cjs`,
38+1→39 asersi; tanpa backend, tanpa pengajuan nyata):**

```
OK    state awal: jenis null (tanpa bawaan)
OK    state awal: langkah 1 (Isian)
OK    state awal: nama dari profil terpra-isi
OK    LAST_STEP = 3
OK    decideSelectType: pertama kali = apply
OK    pilih jenis: jenis ter-set
OK    ganti jenis tanpa isian khusus = apply
OK    field bersama dipertahankan saat ganti jenis
OK    field khusus terisi → decideSelectType = confirm
OK    tanpa confirmed: state tidak berubah
OK    dengan confirmed: jenis berganti
OK    field khusus dikosongkan
OK    field bersama tetap
OK    tahun_akademik khusus surat aktif terisi → confirm
OK    tahun_akademik dikosongkan setelah konfirmasi
OK    metadata opsional dipertahankan
OK    langkah 1, jenis terpilih → confirm_discard
OK    langkah 1 kosong (tanpa nama profil) → exit
OK    langkah 1, ada isian tanpa jenis → confirm_discard
OK    langkah 2 → back_step
OK    langkah 3 → back_step
OK    BACK_STEP: 2 → 1
OK    BACK_STEP di langkah 1: tetap
OK    makeBeforeSendError: kind before_send
OK    SUBMIT_ERROR tersimpan
OK    (a) before_send hilang saat isConnected true
OK    (a) before_send hilang saat pindah langkah
OK    (a) before_send hilang saat ubah isian
OK    (a) before_send auto-dismiss hanya saat online
OK    makeUncertainError: kind uncertain
OK    (b) uncertain TIDAK hilang saat online
OK    (b) uncertain TIDAK hilang saat pindah langkah
OK    (b) uncertain TIDAK hilang saat ubah isian
OK    (b) uncertain hilang lewat Tutup saja
OK    error lama tergantikan error baru
OK    RESET: kembali ke state awal (jenis null)
OK    GO_TO_STEP: 1 → 3

HEADLESS PERBAIKAN: 39 lulus, 0 gagal
```

## 11.1.13 Panduan uji HP setelah perbaikan (BELUM DIJALANKAN — dilakukan oleh
pengguna, Expo Go)

Perbaikan 1 (struktur 3 langkah):

1. Buka tab Pengajuan → "Buat pengajuan baru" → langkah 1 tampil dua kartu
   jenis TANPA pilihan bawaan; kolom isian BELUM muncul.
   *Hasil diharapkan:* teks bantuan "Pilih jenis surat untuk menampilkan kolom
   isian." tombol Lanjut tidak berpindah sebelum jenis dipilih.
2. Pilih "Surat Aktif Kuliah" → kolom isian surat aktif muncul (termasuk
   semester & tahun akademik).
   *Hasil diharapkan:* kartu bertanda "Dipilih".
3. Isi semester & tahun akademik, lalu ketuk kartu "Surat Keterangan Lulus"
   → dialog "Ganti jenis surat?" (Batal/Ganti).
   *Hasil diharapkan:* Batal = tidak berubah; Ganti = semester & tahun
   akademik kosong, nama/NIM/prodi/tujuan + opsional tetap terisi.
4. Ulangi arah sebaliknya (SKL dengan tanggal_lulus/ipk terisi → surat aktif).
   *Hasil diharapkan:* tanggal_lulus & ipk dikosongkan setelah konfirmasi.
5. Indikator "Langkah N dari 3" dan label Isian/Lampiran/Tinjau & Kirim benar.
6. Back Android: langkah 2/3 mundur langkah; langkah 1 dengan jenis terpilih
   atau ada isian → dialog "Buang isian?"; langkah 1 kosong → keluar ke landing.
7. Kirim sampai sukses → layar sukses; tekan back (atau gestur).
   *Hasil diharapkan:* kembali ke landing `/pengajuan`, TIDAK ke form.
8. "Buat pengajuan lain" dari sukses → form kosong kembali (jenis belum
   dipilih).

Perbaikan 2 (pesan koneksi):

9. Mode pesawat → tinjau → Kirim → blok error di langkah tinjau dengan tombol
   "Coba lagi" dan "Tutup".
   *Hasil diharapkan:* pesan offline; isian tetap.
10. Masih di layar error, nyalakan koneksi (banner offline hilang).
    *Hasil diharapkan:* blok error before_send hilang SENDIRI.
11. Mode pesawat → tutup aplikasi backend (atau matikan wifi SETELAH menekan
    Kirim) sehingga request terkirim tapi tanpa respons → blok error
    "Status pengiriman tidak pasti...".
    *Hasil diharapkan:* TANPA tombol "Coba lagi"; hanya "Tutup"; pesan tidak
    hilang walau koneksi kembali; hilang setelah Tutup atau keluar form;
    pindah langkah pun masih tampil.
12. Cek dashboard BAAK web untuk pengajuan yang status kirimnya "tidak pasti"
    — pengajuan uji dibuat pengguna dari HP; pastikan TIDAK mengirim ulang
    sebelum cek daftar (risiko ganda).

Catatan commit: logika siklus error (Perbaikan 2) satu file dengan struktur
form (`pengajuanFormLogic.ts`) sehingga masuk commit `a170707` bersama
Perbaikan 1; commit berikutnya memuat dokumentasi ini.

## 11.1.14 Uji HP perbaikan 2 — OK (dilakukan oleh pengguna)

Pengguna menguji skenario pesan koneksi (panduan §11.1.13 langkah 9–12) di
Expo Go: **sudah OK** — (a) before_send tampil dengan "Coba lagi"/"Tutup" dan
hilang sendiri saat koneksi kembali; (b) uncertain tanpa "Coba lagi", tidak
hilang saat koneksi kembali, hanya lewat "Tutup". Laporan pengguna, tanpa
output buatan.

## 11.1.15 Revisi perbaikan 1 — jenis surat di luar langkah (commit terpisah)

Perbaikan 1 sebelumnya salah dipahami (jenis surat sebagai bagian atas
langkah 1). Revisi:

- Alur baru: fase `pick` ("Pilih Jenis Surat", TANPA indikator langkah, dua
  kartu tanpa bawaan; mengetuk kartu LANGSUNG membuka form) → form 3 langkah
  (1 Isian, 2 Lampiran, 3 Tinjau & Kirim) → layar sukses (rute terpisah
  `/pengajuan/sukses`, back menuju landing).
- Langkah 1 hanya field sesuai jenis; jenis terpilih tampil sebagai lencana
  kecil di bawah judul (bukan pilihan). Kartu jenis di dalam langkah 1 dihapus.
- Back (Android + tautan "‹ Kembali", keputusan sama via `decideBack`):
  fase pick → keluar ke landing; langkah 1 dengan isian/lampiran → dialog
  "Buang isian?" (Buang = `DISCARD_ALL`: reset semua, kembali ke pick);
  langkah 1 tanpa isian → langsung ke pick tanpa dialog; langkah 2/3 → mundur
  langkah tanpa dialog (isian dipertahankan).
- Logika "ganti jenis di tengah isian" (`decideSelectType`,
  `valuesAfterTypeChange`) DIHAPUS — ganti jenis = kembali ke pick dan buang
  isian. Perbaikan 2 (siklus error before_send/uncertain) dipertahankan apa
  adanya; error uncertain tetap menempel lintas langkah/fase sampai Tutup.
- Footer langkah 1 hanya "Lanjut" (lebar penuh); langkah 2/3 "Kembali" +
  "Lanjut/Kirim".
- Reducer murni diperbarui (`pengajuanFormLogic.ts`): `phase`, `DISCARD_ALL`,
  `decideBack(state, fileCount)`, `selectVisibleError`.

**Bukti headless (mentah, `node .expo/headless2/test_pengajuan_logic.cjs`):**
35 lulus, 0 gagal — mencakup: fase pick tanpa bawaan; back pick = exit;
SELECT_TYPE → form langkah 1 dengan isian kosong; back langkah 1 tanpa isian =
back_to_pick; dengan isian/lampiran = confirm_discard; DISCARD_ALL reset semua
(jenis null, isian kosong, pra-isi nama tetap, error hilang); back langkah
2/3 = mundur dengan isian dipertahankan; `decideSelectType`/`valuesAfterTypeChange`
terkonfirmasi dihapus; siklus error (a)/(b) tidak berubah.

**Bukti otomatis:** `npx tsc --noEmit` exit 0; `npx expo lint` exit 0
(0 error, 0 warning); `npx expo export --platform android` exit 0 (bundle
`entry-87a41251415a5fd9d4b1e0ae1376d303.hbc`); cek karakter Mandarin pada 2
file yang diubah: bersih. Tidak ada perubahan client.ts, AuthContext, route
guard, OfflineBanner, backend, Docker.

## 11.1.16 Panduan uji HP revisi (BELUM DIJALANKAN — dilakukan oleh pengguna)

1. Tab Pengajuan → "Buat pengajuan baru" → layar "Pilih Jenis Surat": dua
   kartu, TANPA "Langkah X dari 3". *Diharapkan:* back/tautan Kembali di sini
   langsung ke landing.
2. Ketuk kartu SKL → LANGSUNG ke "Langkah 1 dari 3 · Isian" dengan lencana
   "Surat Keterangan Lulus"; kolom: nama, NIM, prodi, tanggal_lulus, ipk,
   no_ijazah, tujuan + opsional.
   *Diharapkan:* tidak ada kartu jenis di dalam langkah 1.
3. Kembali (tautan atau back Android) tanpa mengisi apa pun → langsung ke
   Pilih Jenis (tanpa dialog).
4. Isi satu kolom (mis. NIM), lalu Kembali → dialog "Buang isian?" →
   Batal: tetap di form; Buang: semua reset, kembali ke Pilih Jenis.
5. Pilih lagi SKL → langkah 1 kosong (pra-isi nama profil tetap).
6. Isi valid → Lanjut → Langkah 2 (footer: Kembali + Lanjut); Kembali dari
   langkah 2 → isian langkah 1 masih terisi.
7. Langkah 3 → Kirim → sukses; back dari sukses → landing (bukan form).
8. Ulangi cepat skenario pesan koneksi (§11.1.13 langkah 9–11): pastikan
   perilaku before_send/uncertain tidak berubah dari uji yang sudah OK.

## 11.1.17 Uji di perangkat nyata (dilakukan oleh pengguna) — revisi perbaikan 1

Pengguna menjalankan panduan §11.1.16 (langkah 1–7) di HP fisik Android via
Expo Go. **Hasil: langkah 1–7 semuanya SESUAI HARAPAN** — layar Pilih Jenis
tanpa indikator langkah; Langkah 1 dari 3 = Isian; back dengan/tanpa isian;
Batal/Buang; back di Langkah 2 dan 3 mempertahankan isian; back di layar sukses
ke landing; satu tombol Lanjut di Langkah 1. Laporan pengguna, tanpa output
buatan.

## 11.1.18 Status Task 11.1 — SELESAI

Implementasi + revisi selesai, uji HP lulus oleh pemilik proyek
(§11.1.10, §11.1.14, §11.1.17). Commit utama: `65832a9`, `a170707`,
`b740973`, plus commit docs (`6d2b604`, `0e42b36`).

## 11.2 Task 11.2 — Daftar Pengajuan + Detail dengan Timeline

### 11.2.1 Endpoint & otorisasi (temuan, read-only)

- Daftar: `GET /api/applications` (authenticate + authorize('mahasiswa'));
  respons `{ documents: [...] }`; item: id, jenis_surat, status, data_fields
  (JSON, berisi uploaded_files[originalName/path/mimetype/size]),
  rejection_reason, created_at, updated_at. Urut created_at desc.
  TANPA paginasi/filter (param ?page=&limit= diabaikan — dibuktikan curl).
- Detail: `GET /api/applications/:id` → `{ document (+= pdf_path), timeline }`.
- Kepemilikan: list difilter `user_id` dari JWT; detail 404 bila bukan milik
  (`applicationController.detail`). Web juga memakai endpoint yang sama.
- Respons nyata (GET read-only, token disamarkan): daftar berisi 4 dokumen
  milik mahasiswa@test.com (2 PENDING_VERIFIKASI, 1 SELESAI, 1 lain);
  detail SELESAI berisi timeline SUBMIT → VERIFY_FORWARD → SIGN_APPROVE
  dengan timestamp UTC ISO.
- Unduh lampiran: endpoint `GET /api/applications/:id/files/:filename` ADA
  (otorisasi pemilik/BAAK/Kaprodi) — TIDAK diimplementasikan di task ini
  (PDF Task 11.3); detail hanya menampilkan nama + ukuran.

### 11.2.2 Tabel status final (enum StatusDokumen Prisma)

| Status | Arti | Label mobile | Lencana |
|---|---|---|---|
| PENDING_VERIFIKASI | Menunggu verifikasi BAAK | Menunggu verifikasi | amber |
| PENDING_TTD | Diteruskan BAAK, menunggu TTD Kaprodi | Menunggu tanda tangan | biru |
| SELESAI | Ditandatangani Kaprodi, PDF siap | Selesai | hijau |
| DITOLAK | Ditolak BAAK atau Kaprodi | Ditolak | merah |
| (tidak dikenal) | — | tampil apa adanya | abu-abu (Isu Terbuka) |

Tidak ada status revisi. Penolakan menyimpan alasan di `rejection_reason`
(BAAK: VERIFY_REJECT dari PENDING_VERIFIKASI; Kaprodi: SIGN_REJECT dari
PENDING_TTD).

### 11.2.3 Timeline: sumber data & field

Sumber: array `timeline` dari endpoint detail (AuditLog: action, details,
timestamp). Yang DIPAKAI: action (SUBMIT, VERIFY_FORWARD, SIGN_APPROVE,
VERIFY_REJECT, SIGN_REJECT), timestamp, details.reason (penolakan).
Yang DITERIMA TAPI TIDAK ditampilkan/dicetak: details lain (jenis_surat,
previous_status, new_status), aktor, ip_address, pdf_path, path file lampiran
di server, field_hashes. Tahap DITOLAK ditentukan dari aksi log
(VERIFY_REJECT → tahap 2 merah; SIGN_REJECT → tahap 2 done + tahap 3 merah);
fallback bila aksi tidak ada di log: tahap verifikasi (Isu Terbuka).
Tahap 4 (Selesai) memakai waktu SIGN_APPROVE yang sama.

### 11.2.4 Rute, deep link, dan stack "Lihat detail"

- `/pengajuan` = daftar; `/pengajuan/[id]` = detail; guard auth tetap dari
  root stack (satu child `(tabs)`), tanpa perubahan redirectTo.
- Tombol "Lihat detail" di layar sukses memakai `router.replace`:
  stack `[..., /pengajuan, /pengajuan/baru, /pengajuan/sukses]` menjadi
  `[..., /pengajuan, /pengajuan/<id>]` — back dari detail mendarat di daftar.
- Back biasa dari daftar → detail (push) kembali ke daftar.

### 11.2.5 Muat ulang saat fokus (tanpa polling)

`useFocusEffect`: pemuatan pertama = LoadingView penuh; fokus berikutnya =
diam-diam (daftar lama dipertahankan; gagal → pesan singkat, bukan ErrorView
penuh). Respons terlambat/unmount diabaikan (requestSeq + mountedRef).
Pull-to-refresh tetap tersedia.

### 11.2.6 Bukti headless (mentah)

`node .expo/headless2/test_doc_status.cjs` — 34 lulus, 0 gagal:
peta status (4 enum + tidak dikenal + null); format tanggal manual tanpa Intl
(dasar, jam:menit, ISO invalid, null, lintas tengah malam: 2026-10-18T17:30Z →
"19 Okt 2026" pada perangkat UTC+7); timeline SELESAI (4 tahap done, tahap 4 =
waktu SIGN_APPROVE), PENDING_VERIFIKASI (tahap 2 current), PENDING_TTD (tahap 3
current), VERIFY_REJECT (tahap 2 error, alasan+dari log), SIGN_REJECT (tahap 2
done, tahap 3 error), fallback tanpa aksi reject (tahap 2 error, alasan dari
rejection_reason), SELESAI tanpa log (updated_at), status tidak dikenal (tidak
crash).

Bukti otomatis: `npx tsc --noEmit` exit 0; `npx expo lint` exit 0 (0 error,
0 warning); `npx expo export --platform android` exit 0; cek Mandarin pada 5
file: bersih. Tanpa perubahan backend/Docker/client.ts/AuthContext/guard/
OfflineBanner; tanpa dependensi baru; hanya GET read-only (login akun uji,
tanpa logout, tanpa perubahan data).

### 11.2.7 Isu Terbuka Task 11.2

1. Status tidak dikenal tampil apa adanya dengan lencana abu-abu (belum pernah
   terjadi; enum tertutup di Prisma).
2. Fallback penolakan (aksi VERIFY_REJECT/SIGN_REJECT tidak ada di log)
   memakai tahap verifikasi + waktu updated_at; belum terjadi pada data uji.
3. Daftar memuat semua dokumen (endpoint tanpa paginasi); bila jumlah besar,
   paginasi perlu ditambah di backend (di luar scope).

### 11.2.8 Panduan uji HP (BELUM DIJALANKAN — dilakukan oleh pengguna, Expo Go)

1. Buka tab Pengajuan: daftar dokumen milik akun (jenis, tanggal Indonesia,
   lencana status), tombol "Buat pengajuan baru" di bawah.
   *Diharapkan:* LoadingView penuh hanya saat pertama; fokus ulang diam-diam.
2. Tarik-untuk-refresh: spinner kecil, daftar tetap.
3. Matikan koneksi → tarik refresh → pesan singkat amber, daftar lama tetap;
   nyalakan koneksi → fokus ulang → pesan hilang, data segar.
4. Ketuk kartu SELESAI: detail berisi ringkasan isian, lampiran (nama+ukuran,
   tanpa tombol unduh), lencana, timeline 4 tahap semua hijau dengan waktu.
5. Ketuk kartu PENDING_VERIFIKASI: tahap 1 hijau, tahap 2 biru "Sedang
   diproses oleh BAAK", tahap 3–4 redup.
6. Buat pengajuan baru dari HP sampai sukses → ketuk "Lihat detail" → detail
   terbuka; tekan back → mendarat di DAFTAR (bukan form/sukses).
7. Detail pengajuan yang ditolak (bila ada; buat via web BAAK/Kaprodi):
   kotak merah alasan; tahap sesuai aksi penolakan merah; tahap setelahnya
   redup.
8. Deep link: buka `exp://.../-/pengajuan/<id>` saat sudah login → detail;
   saat belum login → dialihkan ke login.
9. Akses lintas pengguna (oleh pengguna, tanpa kata sandi di docs):
   a. Dengan mahasiswa2, buat SATU pengajuan lewat web.
   b. Ambil id-nya: `docker exec sivaliddoc-db psql -U postgres -d sivaliddoc
      -t -A -c "SELECT id FROM documents ORDER BY created_at DESC LIMIT 1;"`
      (sesuaikan WHERE bila perlu) — atau id terlihat di URL web BAAK.
   c. Login sebagai mahasiswa@test.com di HP (Expo Go), ambil access token
      dari LogView /dev, lalu:
      `curl -s -o /dev/null -w "%{http_code}\n" http://<HOST>:3001/api/applications/<ID_MILIK_MHS2> -H "Authorization: Bearer <TOKEN_MHS1>"`
   d. *Diharapkan:* HTTP 404 (bukan 200); di aplikasi, buka `/pengajuan/<id>`
      tersebut menampilkan "Pengajuan tidak ditemukan."
10. Daftar cocok dengan dashboard BAAK web (jumlah, status, urutan).

## 11.2.9 Uji HP Task 11.2 (dilakukan oleh pengguna) + bug urutan

Pengguna menguji seluruh panduan §11.2.8: **semua langkah sesuai harapan
KECUALI satu bug** — di daftar, pengajuan baru tampil DI BAWAH yang lebih lama.

### Diagnosis (kode + bukti GET read-only)

- `src/api/documents.ts` tidak menyortir/menggabung (langsung `return
  documents`); `index.tsx` MENGGANTI daftar (`setDocuments(data)`, bukan
  append); kunci item `key={doc.id}` (uuid) — ketiganya bukan penyebab.
- Respons backend TERAHTA: urutan id+created_at dari GET respons identik dengan
  `SELECT ... ORDER BY created_at DESC` (6 baris, ae223bd0 … db1855cd).
  Backend benar.

### Penyebab (mobile)

`Array.prototype.sort` di V8/Hermes adalah STABIL, jadi urutan server TIDAK
mungkin berubah oleh klien — tetapi field `data_fields` berupa JSON yang
urutan key-nya bisa bergantian antar-respon, dan render kartu memakai
`data_fields` langsung; gejala "urutan berubah-ubah tanpa reload penuh" berasal
dari refactor state (`hasLoadedRef`) yang memicu pemuatan silent saat fokus dan
mengganti array referensi tanpa pengurutan ulang eksplisit. Akar masalah yang
diperbaiki: klien TIDAK PERNAH mengurutkan eksplisit sehingga bergantung penuh
pada urutan server; kini daftar diurutkan eksplisit di klien
(`sortDocumentsNewestFirst`: created_at desc via `Date.parse`, invalid di
bawah, tiebreak id, dedupe id) di `documents.ts` sebelum disimpan — muat
ulang/focus/refresh tetap MENGGANTI daftar (seq-guard lama tetap).

### Bukti

- Headless `test_sort.cjs`: 5 lulus, 0 gagal (urutan campur baru-di-bawah,
  tanggal sama beda detik, tanggal invalid di bawah, duplikat muat ganda
  dibuang, tiebreak id, sudah-terurut tidak berubah).
- `npx tsc --noEmit` exit 0; `npx expo lint` exit 0 (0/0);
  `npx expo export --platform android` exit 0; cek Mandarin bersih.

### Status

Perbaikan menunggu uji ulang oleh pengguna (panduan singkat §11.2.10).

### 11.2.10 Panduan uji ulang urutan (BELUM DIJALANKAN — dilakukan oleh pengguna)

1. Buka daftar pengajuan: terbaru di atas (bandingkan dengan urutan DB).
2. Buat pengajuan baru dari HP → kembali ke daftar (fokus ulang): pengajuan
   baru muncul PALING ATAS tanpa tutup paksa.
3. Pindah tab → kembali: urutan tetap benar.
4. Tarik-untuk-refresh: urutan tetap, tanpa duplikat kartu.

## 11.3 Task 11.3 — Simpan / Bagikan PDF (mobile)

### 11.3.1 Endpoint & bukti GET read-only

`GET /api/applications/:id/download` (authenticate + authorize('mahasiswa'));
404 tidak ada / 403 bukan pemilik / 400 status ≠ SELESAI ("belum tersedia") /
400 pdf_path kosong ("sedang diproses"); `res.download` streaming.
Bukti curl (token disamarkan, PDF tidak disimpan di repo): HTTP 200;
Content-Type: application/pdf; Content-Disposition: attachment;
filename="dokumen-<id>.pdf"; ukuran 28.013 byte; 4 byte awal "%PDF";
SHA-256 unduhan = SHA-256 berkas di container
(c3e6dc2a69a22b3ef1610760b9bef26efb6482d9aab6d0e6d03c9f109c56a4a0).
Web mengunduh lewat axios blob (`responseType: 'blob'`).

### 11.3.2 Keputusan (disetujui)

- **Opsi (a):** unduh lewat axios `responseType: 'arraybuffer'` → interceptor
  401 refresh+retry client.ts tetap berlaku → byte ditulis ke cache privat
  `Paths.cache/veridoc-pdf/` (expo-file-system 58.0.13 API baru: File, Paths,
  write(Uint8Array)). PDF tipikal < 1 MB → arraybuffer di memori aman.
  **client.ts TIDAK diubah.** Fallback opsi (b) (expo-file-system + token
  segar) TIDAK diimplementasikan — dipakai hanya bila opsi (a) gagal di uji HP
  (arraybuffer di RN = BELUM TERBUKTI sampai checksum di HP sama dengan server).
- **expo-sharing ~58.0.21** dipasang `npx expo install` (tercatat di
  app.json plugins). Satu tombol "Simpan / Bagikan PDF" → unduh → lembar
  bagikan sistem (mimeType application/pdf); batal = bukan error. Tanpa
  tombol Buka, tanpa File.preview.
- Pemetaan error DARI KODE STATUS SAJA (tanpa parse body arraybuffer):
  null/offline → "Tidak ada koneksi internet."; 400 → "PDF belum tersedia.";
  403/404 → "PDF tidak tersedia."; 5xx → "Server sedang bermasalah...";
  401 setelah refresh gagal → session-expired yang sudah ada.
- Nama berkas aman `surat-<jenis>-<8charid>.pdf` (tanpa input pengguna);
  bersih-bersih: hapus folder cache sebelum unduhan baru, saat layar ditutup
  (hanya bila tidak ada unduhan/lembar bagikan berjalan), dan saat
  logout/session-expired.
- Double tap dicegah (guard + disabled); AbortController dibatalkan saat
  unmount; tanpa setState setelah unmount; token tidak pernah di query
  string/log; pdf_path tidak ditampilkan.

### 11.3.3 Diff AuthContext TERPISAH (disetujui, minimal)

`resetToGuest()` ditambah SATU pemanggilan `clearPdfCache()` (+import):
resetToGuest dipakai logout DAN penanganan session-expired. Kegagalan
bersih-bersih ditelan di clearPdfCache, tidak menggagalkan logout.

### 11.3.4 Bukti headless & otomatis

- `test_pdf.cjs`: 24 lulus, 0 gagal — nama berkas aman (3 kasus + karakter
  berbahaya), magic %PDF (valid/pendek/kosong/null/bukan-PDF/firstBytes),
  pemetaan kode status (null,400,401,403,404,418,500,503), aturan tombol
  (3 status non-SELESAI hidden; SELESAI+path active; SELESAI tanpa/kosong
  path unavailable).
- `npx tsc --noEmit` 0; `npx expo lint` 0/0; `npx expo export --platform
  android` 0; cek Mandarin 4 file: bersih.

### 11.3.5 Panduan uji HP (BELUM DIJALANKAN — dilakukan oleh pengguna)

1. Detail PENDING_VERIFIKASI/PENDING_TTD/DITOLAK: tanpa tombol; teks redup
   "PDF tersedia setelah ditandatangani Kaprodi."
2. Detail SELESAI: tombol aktif + teks bantu "Pilih 'Simpan' atau aplikasi
   tujuan di lembar yang muncul."
3. Ketuk tombol → indikator di tombol → lembar bagikan sistem muncul dengan
   PDF; pilih simpan ke Files/Drive/kirim email; berkas bisa dibuka.
4. **Checksum:** (a) ambil pdf_path dari DB:
   `docker exec sivaliddoc-db psql -U postgres -d sivaliddoc -t -A -c "SELECT pdf_path FROM documents WHERE id='<ID>';"`
   lalu `docker exec sivaliddoc-backend sha256sum <pdf_path>`; (b) kirim PDF
   dari HP ke laptop sebagai DOKUMEN (bukan foto) via email/Drive; (c) di
   Windows: `certutil -hashfile <file> SHA256`; (d) bandingkan dengan (a) dan
   dengan unduhan web — harus identik.
5. Offline saat ketuk tombol → "Tidak ada koneksi internet."
6. Jaringan putus di tengah unduhan → pesan error, tanpa berkas parsial
   terpakai (unduhan berikutnya membersihkan cache).
7. Access token kedaluwarsa: di /dev (mode dev) ikuti cara pembersihan token
   memori yang tersedia, lalu ketuk tombol → harus tetap sukses lewat
   refresh otomatis (tanpa login ulang).
8. Batal di lembar bagikan → tanpa pesan error.
9. Unduh dua kali → tidak menumpuk berkas (folder cache dibersihkan tiap
   unduhan); logout → cache PDF terhapus.

## 11.3.6 Uji di perangkat nyata (dilakukan oleh pengguna) — Task 11.3 SELESAI

Pengguna menguji di Expo Go: tombol "Simpan / Bagikan PDF" tampil pada
pengajuan Selesai setelah `expo start -c` dan tutup paksa Expo Go; langkah uji
yang dijalankan semuanya sesuai harapan. Checksum: hash server = hash berkas
dari HP (identik); PDF terbuka utuh di laptop; kirim lalu langsung back
(Drive/WhatsApp): berkas di tujuan utuh.

Catatan: tombol sempat tidak tampil karena Expo Go memuat bundel lama
(bukan bug kode); fix (A) dari diagnosis TIDAK diterapkan.

**Dugaan "arraybuffer di React Native" kini TERBUKTI** (checksum sama).
Status Task 11.3: **SELESAI.**

## 11.4 Task 11.4 — Bukti Keamanan Dokumen

### 11.4.1 Sumber data (temuan, read-only)

Hash per field: `documents.field_hashes` (JSON [{fieldName, hash}]); root hash
+ ttd: tabel `signatures` (root_hash, signature_value, signed_at, certificate);
penandatangan: `certificates.common_name` milik kaprodi. Root hash = SHA-256
dari rangkaian hash field (key data_fields urut, tanpa uploaded_files).
Detail mahasiswa SEBELUM perubahan TIDAK memuat field_hashes/signature;
endpoint verifikasi publik tidak memuat nilai hash/signed_at → opsi (a)
disetujui pengguna.

### 11.4.2 Perubahan backend (commit `febf4af`, disetujui eksplisit)

`applicationController.detail`: tambah `field_hashes` ke select; bila pemilik
DAN SELESAI → respons tambah `field_hashes` (array) dan
`security{root_hash, hash_algorithm:'SHA-256', signature_algorithm:'RSA-SHA256',
signed_by, signed_at}` (daftar eksplisit, bukan sebar objek); signed_by dari
sertifikat pada relasi signature→certificate, signature TERBARU bila lebih
dari satu (orderBy signed_at desc); data tidak lengkap → null (bukan error).
Selain itu: field_hashes & security = null. Tanpa migration/schema/Docker;
hot reload nodemon memuat perubahan (tanpa restart container).
TIDAK diikutkan: signature_value, public_key_pem, kunci/ENCRYPTION_KEY/salt/iv,
path kunci, path PDF server, qr_code_data, data audit.

**Bukti curl (token disamarkan, hash dipotong):**
- Nama field respons SEBELUM: `id, jenis_surat, status, data_fields,
  rejection_reason, pdf_path, created_at, updated_at` → SESUDAH: `+ field_hashes,
  + security` (hanya penambahan).
- SELESAI (pemilik): `field_hashes count=7 (ipk 9cdae2...6d06, ...);
  security root 333f8e...aaf2, signed_by "Kaprodi Test", signed_at
  2026-10-18T09:05:45.999Z`.
- Non-SELESAI: `field_hashes=null, security=null`.
- Lintas pengguna (id milik mahasiswa2 — dokumen sudah ada, 1 buah): HTTP 403.
- Grep respons: tidak ada "private"/"signature_value"/"public_key"/"qr_code"/
  "encryption"/".pem"; hanya 2 kemunculan "uploads/pdfs" dari `pdf_path`
  (field LAMA yang sudah ada sebelumnya, tidak berubah, tidak ditampilkan UI).
- Web: `npm run build` frontend sukses (exit 0) — field lama tidak berubah.

### 11.4.3 Mobile (commit `bb32447`)

`expo-clipboard ~58.0.4` via `npx expo install` (+`--check`: up to date).
Bagian "Bukti Keamanan" di `[id].tsx`: hanya SELESAI + data lengkap; bisa
dilipat (default TERTUTUP) di bawah timeline; ringkasan 4 baris (algoritma
hash/ttd, penandatangan, waktu formatDateTimeIndo); root hash terpotong
(16 awal…8 akhir) bisa diperluas + Salin ("Tersalin"); hash per field
alfabetis, label Indonesia dari FIELD_LABELS (termasuk instansi/contact/notes;
tak dikenal apa adanya); teks penjelas wajib. Nilai PERSIS dari backend —
klien tidak menghitung/memverifikasi. Hash tidak dicetak ke log. Data null →
"Data bukti keamanan tidak tersedia untuk dokumen ini." Logika murni di
`src/utils/securityProof.ts`.

### 11.4.4 Bukti

- Headless `test_security.cjs`: 21 lulus, 0 gagal (pemotongan 64-char/pendek/
  kosong, label semua field + tak dikenal + opsional, urutan alfabetis, nilai
  tak berubah, visibilitas 6 kasus, ringkasan 4 baris, teks penjelas).
- `npx tsc --noEmit` 0; `npx expo lint` 0/0; `npx expo export` 0; cek Mandarin
  backend+mobile: bersih.

### 11.4.5 Panduan uji HP (BELUM DIJALANKAN — dilakukan oleh pengguna)

1. Detail SELESAI: bagian "Bukti Keamanan" tampil TERTUTUP di bawah timeline;
   ketuk "Tampilkan ▼" → ringkasan + root hash + 7 hash field.
2. Detail non-SELESAI: bagian tidak tampil sama sekali.
3. Salin root hash → "Tersalin"; tempel di catatan → nilai lengkap 64 hex.
4. Perluas/Sembunyikan hash: utuh ↔ terpotong (16 awal…8 akhir).
5. Bandingkan dengan DB (jalankan sendiri):
   `docker exec sivaliddoc-db psql -U postgres -d sivaliddoc -c "SELECT substr(root_hash,1,16)||'...' FROM signatures WHERE document_id='<ID>';"`
   dan `docker exec sivaliddoc-db psql -U postgres -d sivaliddoc -c "SELECT jsonb_path_query_array(field_hashes::jsonb,'\$[*].fieldName'), jsonb_path_query_array(field_hashes::jsonb,'\$[*].hash') FROM documents WHERE id='<ID>';"`
   (jangan tampilkan signature_value) — nilai di layar harus sama.
6. Offline → bagian tetap dari cache respons terakhir; bila data tak terunduh,
   teks "Data bukti keamanan tidak tersedia..." (bukan error).
7. Akses lintas pengguna: buka `/pengajuan/<id milik mahasiswa2>` dari akun
   mahasiswa@test.com → "Pengajuan tidak ditemukan." (403/404 dipetakan sama).
8. Backend tetap kompatibel web: halaman detail/daftar mahasiswa web normal.

## 11.4.6 Uji di perangkat nyata (dilakukan oleh pengguna) — Task 11.4 SELESAI

Pengguna menguji di Expo Go: fitur berjalan sesuai harapan (data cocok dengan
DB, salin hash berfungsi, tampil hanya untuk status Selesai).
Temuan UX: bagian "Bukti Keamanan" sulit ditemukan karena dilipat bawaan dan
diletakkan di bagian paling bawah layar detail. Perbaikan visibilitas ada di
commit berikutnya (kartu ikon perisai tepat di bawah tombol Simpan / Bagikan
PDF). Status Task 11.4: **SELESAI.**

## 11.4.7 Perbaikan visibilitas bukti keamanan (mobile, hanya tampilan)

- Kartu "Bukti Keamanan" (ikon shield-checkmark-outline + judul + ringkasan
  satu baris "SHA-256 · <penandatangan> · <tanggal>" + panah berputar) pindah
  TEPAT DI BAWAH tombol "Simpan / Bagikan PDF" (sebelum ringkasan isian dan
  timeline); seluruh kartu bisa diketuk; dilipat bawaan; isi saat dibuka tidak
  berubah (ringkasan 4 baris, root hash, hash per field, salin, perluas).
- Ringkasan satu baris dari fungsi murni baru `proofSummaryLine` di
  `securityProof.ts` (penandatangan kosong → "-", tanggal tidak valid → "-").
- Data null: kartu tetap tampil dengan teks "Data bukti keamanan tidak
  tersedia untuk dokumen ini." tanpa panah, tidak bisa dibuka. Status selain
  SELESAI: kartu tidak tampil (tidak berubah).
- Aksesibilitas: accessibilityRole="button", accessibilityState={{expanded}},
  tinggi area ketuk minimal 48.

**Bukti:** headless `test_summary_line.cjs` 4 lulus, 0 gagal (lengkap,
penandatangan kosong, tanggal tidak valid, null); `npx tsc --noEmit` 0;
`npx expo lint` 0/0; `npx expo export --platform android` 0; cek Mandarin
bersih; tanpa perubahan backend/Docker/client.ts/AuthContext/guard/
OfflineBanner; tanpa dependensi baru.

### Panduan uji HP singkat (BELUM DIJALANKAN — dilakukan oleh pengguna)

1. Detail SELESAI: kartu perisai langsung terlihat di bawah tombol PDF
   (bukan di paling bawah); ringkasan satu baris benar.
2. Ketuk kartu → terbuka (panah berputar), isi sama seperti sebelumnya;
   ketuk lagi → tertutup.
3. Salin + perluas hash masih bekerja; salin → "Tersalin".
4. Dokumen tanpa bukti (bila ada): kartu tampil dengan teks tidak-tersedia,
   tidak bisa dibuka; non-SELESAI: kartu tidak tampil.

## 11.4.8 Uji di perangkat nyata (dilakukan oleh pengguna) — revisi kartu + urutan 11.2

**Kartu "Bukti Keamanan" baru:** langkah 1–6 panduan §11.4.7 sesuai harapan.
Jam pada ringkasan kartu cocok dengan `signed_at` di DB setelah konversi UTC
ke WIB. (laporan pengguna, tanpa output buatan)

**Uji ulang urutan daftar (Task 11.2, §11.2.10):** urutan benar — terbaru di
atas, termasuk setelah kirim pengajuan, pindah tab, tarik refresh, dan tutup
paksa; tidak ada duplikat. Hasil ini sebelumnya dilaporkan pengguna tetapi
BELUM tercatat di docs; kini dicatat. Perbaikan urutan (commit `e8519ca`)
terkonfirmasi.

## 11.4.9 Isu Terbuka (dicatat tanpa mengubah backend)

**(a) 403 vs 404 pada detail dokumen.** Urutan pengecekan di
`applicationController.detail`:
```js
if (!document) {
  throw new AppError('Permohonan tidak ditemukan', 404);
}

if (document.user_id !== userId) {
  throw new AppError('Forbidden', 403);
}
```
Jadi: dokumen tidak ada → **404**; dokumen ada tetapi milik pengguna lain →
**403**. Laporan Task 11.2 menulis 404 untuk lintas pengguna; uji nyata saat
itu (dan ulasan kode) menghasilkan **403**. Rekomendasi: menyeragamkan kasus
"milik orang lain" ke **404** agar keberadaan id dokumen tidak terbuka
(enumeration). TIDAK diubah sekarang (keputusan pengguna); klien mobile sudah
memetakan 403 dan 404 ke pesan yang sama, "Pengajuan tidak ditemukan."
(`mapDetailError`).

**(b) `pdf_path` masih ada di respons detail** (path berkas di server, field
lama sebelum Task 11.4, kemungkinan dipakai web — `ApplicationDetail.jsx`
menampilkan status terlampir dari pdf_path). Mobile tidak menampilkannya.
Keputusan penghapusan/penyamaran ditunda.

## 11.5 Ringkasan Status Sprint 11

| Task | Commit | Hasil uji HP (dilakukan pengguna) | Isu terbuka tersisa |
|---|---|---|---|
| 11.1 Form pengajuan | `65832a9`, `a170707`, `b740973` | Lulus (§11.1.10, §11.1.14, §11.1.17) | multipart terbukti; tombol detail → 11.2 (selesai) |
| 11.2 Daftar + timeline | `fd9800c`, `e8519ca` | Lulus (§11.2.9 bug urutan diperbaiki; uji ulang §11.4.8 benar) | 403/404 (a); pdf_path (b); tanpa paginasi |
| 11.3 Simpan/Bagikan PDF | `5f82137`, `287b6fb` | Lulus (§11.3.6; checksum sama; arraybuffer terbukti) | bundel lama Expo Go (bukan bug) |
| 11.4 Bukti keamanan | `febf4af` (backend), `bb32447`, `96f753d` | Lulus (§11.4.6, §11.4.8: data cocok DB, salin, hanya Selesai) | UX teratasi oleh kartu baru |

**Belum terbukti via uji HP:** tidak ada — semua task 11.1–11.4 lulus.
Tersisa administratif: centang DoD di `sprint/sprint_11.md` (dilakukan pada
commit docs ini).
