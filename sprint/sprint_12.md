# Sprint 12: Notifikasi dan Verifikasi

**Tujuan:** Mahasiswa menerima push notification saat status pengajuan berubah, dan aplikasi bisa memindai QR pada dokumen untuk menampilkan hasil verifikasi per field.

**Prasyarat:** Sprint 11 selesai. Tabel `device_tokens` dan endpoint registrasi dari Sprint 9 berfungsi.

**Penting:** Push notification Android tidak berjalan di Expo Go. Mulai sprint ini aplikasi dijalankan lewat **development build** (EAS Build).

---

## Aturan Umum untuk Agent pi (berlaku di semua task)

```text
- Baca kode yang sudah ada sebelum menulis apa pun. Jangan menebak nama route, field, atau struktur folder; sesuaikan dengan implementasi saat ini.
- Perintah Prisma/Node dijalankan dari backend/. Perintah Expo dijalankan dari mobile/.
- Jangan mengubah perilaku web. Semua perubahan backend harus kompatibel mundur.
- Jangan klaim selesai tanpa bukti. Sertakan output mentah (curl, query DB, log), jangan diringkas.
- Satu task = satu commit dengan pesan yang jelas.
- Jangan pernah mencetak private key, token, atau secret ke log atau ke klien.
- Jika ada keputusan yang belum disepakati, berhenti dan tanyakan.
- Kerjakan satu langkah pada satu waktu. Jangan lompat ke task lain.
- Setelah mengubah kode, jalankan type-check/lint/test yang tersedia dan tampilkan hasilnya.
- Sprint 8 sudah dipakai untuk fitur lain. Jangan menimpa file, route, atau migration yang sudah ada; ikuti nomor migration terakhir.
```

---

## Task 12.1: Push notification

- [x] Selesai (12.1A backend)
- [x] Selesai (12.1B mobile)

### 12.1A: Backend mengirim push

**Prompt:**

```text
KONTEKS
Saat ini notifikasi real-time web memakai SSE dengan stream token sekali pakai. SSE TETAP dipakai untuk web. Untuk mobile, pengiriman memakai Expo Push Service. Token perangkat ada di tabel device_tokens.

LANGKAH AWAL
Temukan titik di backend tempat notifikasi dibuat/dikirim ke mahasiswa saat status dokumen berubah (diverifikasi BAAK, ditandatangani/selesai, ditolak jika ada). Tuliskan lokasinya sebelum mengubah.

TUGAS
1. Buat service pushNotificationService:
   - kirim ke seluruh device_tokens milik user target lewat Expo Push API (boleh memakai paket expo-server-sdk atau fetch ke endpoint push Expo; pilih yang paling sederhana dan jelaskan alasannya),
   - kirim batch bila token lebih dari satu,
   - isi pesan: title dan body Indonesia, dan data { documentId, status } untuk navigasi saat notifikasi diketuk.
2. Panggil service ini dari titik yang sama dengan notifikasi SSE yang sudah ada, sebagai langkah tambahan.
3. Penanganan hasil: bila Expo mengembalikan error DeviceNotRegistered, hapus token tersebut dari device_tokens.
4. Kegagalan push TIDAK BOLEH menggagalkan atau memperlambat proses utama (perubahan status, penandatanganan): jalankan tidak-blocking dengan try/catch dan log ringkas tanpa mencetak token penuh.

BATASAN
- Jangan mengubah isi atau urutan proses penandatanganan.
- Jangan mengirim data sensitif (hash, isi surat) di payload push; cukup id dan status.

KRITERIA SELESAI
- Perubahan status dokumen memicu push ke perangkat terdaftar.
- Jika Expo/jaringan gagal, status dokumen tetap berubah normal dan error hanya tercatat di log.
- Token tidak valid otomatis terhapus dari DB.
```

**Verifikasi:** log backend (token disamarkan) saat mengubah status via web; `SELECT * FROM device_tokens;` sebelum/sesudah uji token tidak valid; uji dengan Expo Push Tool bila perlu.

### 12.1B: Mobile menerima push

**Prompt:**

```text
TUGAS
1. Install expo-notifications dan expo-device (`npx expo install`). Siapkan EAS: `eas init` untuk mendapatkan projectId, atur `eas.json` dengan profil development (developmentClient: true, distribution internal, android buildType apk).
2. Setelah login berhasil:
   - minta izin notifikasi (Android 13+ membutuhkan izin POST_NOTIFICATIONS) dan tangani penolakan dengan baik (aplikasi tetap berfungsi tanpa push),
   - buat channel notifikasi Android,
   - ambil Expo push token (hanya di perangkat fisik) dan daftarkan ke POST /api/device-tokens.
3. Saat logout, hapus token dari backend (DELETE /api/device-tokens).
4. Handler:
   - notifikasi saat aplikasi di foreground tampil sebagai banner dan memicu refresh data daftar pengajuan,
   - ketukan pada notifikasi (foreground/background/aplikasi tertutup) membuka detail dokumen berdasarkan data.documentId.
5. Tab Notifikasi: tampilkan daftar notifikasi dari endpoint notifikasi yang sudah ada (jika tersedia), tandai belum dibaca, dan perbarui badge pada tab. Jika endpoint belum ada, catat di Isu Terbuka dan jangan menambahnya tanpa persetujuan.

BATASAN
- Jangan mencetak push token penuh di log produksi.
- Aplikasi tidak boleh crash jika izin ditolak atau dijalankan di emulator.

KRITERIA SELESAI
- Token terdaftar di device_tokens setelah login dan terhapus setelah logout.
- Notifikasi diterima pada kondisi foreground, background, dan aplikasi ditutup.
- Mengetuk notifikasi membuka detail dokumen yang benar.
```

**Langkah build:** `eas build --profile development --platform android`, pasang APK di HP, jalankan `npx expo start --dev-client`.

---

## Task 12.2: Scan QR verifikasi publik

- [x] Selesai

**Prompt:**

```text
KONTEKS
Setiap PDF memuat QR untuk verifikasi publik tanpa login. Verifikasi menghasilkan hasil per field (bukan sekadar valid/tidak valid), berdasarkan hash SHA-256 per field dan root hash. Format payload QR dan endpoint verifikasi publik sudah ada.

LANGKAH AWAL
Baca bagaimana QR dibuat (isi payload) dan bagaimana halaman/endpoint verifikasi publik bekerja. Tuliskan format payload dan respons verifikasi sebelum membuat UI.

TUGAS
1. Layar "Pindai QR" (akses dari Beranda), memakai expo-camera (`npx expo install expo-camera`) dengan barcodeTypes ["qr"].
2. Izin kamera: penjelasan singkat sebelum meminta, dan tampilan alternatif bila ditolak.
3. Setelah terbaca: validasi bahwa payload sesuai format sistem sendiri (jangan menembak sembarang URL dari QR). Jika tidak sesuai, tampilkan "QR bukan dokumen VeriDoc".
4. Panggil endpoint verifikasi publik (tanpa Authorization), lalu tampilkan hasil:
   - status keseluruhan (valid / tidak valid / tidak ditemukan),
   - daftar per field dengan status masing-masing (cocok / berubah),
   - penandatangan dan waktu tanda tangan,
   - kondisi sertifikat bila tersedia dari backend.
5. Cegah pemindaian berulang beruntun (debounce/kunci sampai pengguna menutup hasil), dan sediakan tombol "Pindai lagi".
6. Opsi input manual kode/URL verifikasi sebagai cadangan jika kamera sulit membaca.

BATASAN
- Verifikasi dilakukan oleh backend; klien tidak menghitung hash atau memeriksa tanda tangan sendiri.
- Jangan menyimpan hasil pindaian secara permanen.

KRITERIA SELESAI
- Dokumen asli → valid dengan semua field cocok.
- Dokumen yang field-nya sengaja diubah di DB (uji) → tidak valid dan field yang berubah ditandai spesifik.
- QR acak (mis. QR situs web) → ditolak dengan pesan yang tepat.
```

**Verifikasi:** tiga skenario di atas (asli, diubah satu field di DB, QR acak) dengan screenshot dan `curl` ke endpoint verifikasi publik sebagai pembanding. Kembalikan data DB seperti semula setelah uji.

---

## Task 12.3: Pengujian notifikasi di perangkat nyata

- [x] Selesai

**Prompt:**

```text
TUGAS
Buat docs/sprint_12_verification.md berisi tabel skenario beserta hasil (Lulus/Gagal) dan bukti mentah:

1. Push saat aplikasi foreground
2. Push saat aplikasi background
3. Push saat aplikasi ditutup paksa
4. Ketuk notifikasi → membuka detail dokumen yang benar (ketiga kondisi di atas)
5. Izin notifikasi ditolak → aplikasi tetap berjalan normal
6. Logout → tidak lagi menerima push (token terhapus di DB)
7. Login ulang di HP lain dengan akun sama → kedua perangkat menerima push
8. Token tidak valid → terhapus otomatis setelah pengiriman
9. Expo/jaringan gagal → perubahan status tetap sukses

Untuk tiap skenario sertakan: langkah, hasil yang diharapkan, hasil aktual, dan bukti (log/query DB/screenshot).
Skenario yang gagal ditulis jujur di "Isu Terbuka".
```

---

## Definition of Done Sprint 12

- [x] Push berfungsi di foreground, background, dan aplikasi tertutup (uji HP: skenario 1–3 tabel 12.3; aplikasi tertutup = cold start lolos; isu terbuka: SIGN_APPROVE dan jalur bulk belum diuji dengan push nyata)
- [x] Ketukan notifikasi membuka dokumen yang benar (skenario 4: foreground, background, cold start LULUS)
- [x] Scan QR menampilkan hasil per field untuk dokumen asli, diubah, dan QR asing (butir 12.2 LULUS, dilakukan oleh pengguna)
- [x] Kegagalan push tidak mengganggu proses penandatanganan (skenario 9 LULUS: Wi-Fi laptop mati, status tetap berubah)
- [x] `docs/sprint_12_verification.md` berisi bukti mentah (tabel 12.3 + catatan log oleh pengguna)
- [x] Semua task ter-commit (12.0–12.3 di feature/chain-validation-port-migration; isu terbuka tercatat: skenario 7, bulk, receipt, dll.)

## Catatan

- Jika development build gagal, periksa dulu `projectId`, versi SDK, dan koneksi akun EAS sebelum mengubah kode.
- Uji push hanya di perangkat fisik; emulator tidak menghasilkan Expo push token yang valid.
