# Sprint 11: Fitur Inti Mahasiswa

**Tujuan:** Mahasiswa bisa mengajukan surat, memantau statusnya, mengunduh PDF yang sudah ditandatangani, dan melihat bukti keamanan dokumen (root hash dan hash per field) langsung di aplikasi.

**Prasyarat:** Sprint 10 selesai (login, tab, komponen state umum).

**Konteks domain:**
- Dua jenis surat: surat aktif kuliah dan surat keterangan lulus.
- Alur: Mahasiswa mengajukan → BAAK memverifikasi dan meneruskan → Kaprodi menandatangani → sistem membuat PDF, menghitung hash field, menanam QR, dan memberi notifikasi.
- Hash per field disimpan sebagai JSON di `documents.data_fields`; tanda tangan base64.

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

## Task 11.1: Form pengajuan surat

- [x] Selesai

**Prompt:**

```text
KONTEKS
Web sudah punya form pengajuan mahasiswa dan validasi di backend. Aplikasi mobile harus memakai endpoint dan aturan validasi yang SAMA.

LANGKAH AWAL
Baca form pengajuan di frontend web, route/controller pengajuan di backend, dan skema validasinya. Tuliskan daftar field, tipe, dan aturan validasi per jenis surat sebelum membuat UI.

TUGAS
1. Layar Pengajuan (tab Pengajuan): pilih jenis surat (aktif kuliah / keterangan lulus), lalu form field sesuai jenis tersebut.
2. Data identitas yang sudah ada di profil diisi otomatis dan hanya-baca bila web juga memperlakukannya begitu.
3. Validasi klien mencerminkan validasi server; error 400/422 dari server dipetakan ke field yang bersangkutan.
4. Cegah double submit; tampilkan loading dan layar sukses dengan tombol menuju detail pengajuan.
5. Konfirmasi sebelum kirim (ringkasan isian).

BATASAN
- Jangan menambah/menghapus field dari yang dipakai web.
- Jangan mengubah endpoint pengajuan; jika ada kebutuhan perubahan backend, berhenti dan tanyakan.

KRITERIA SELESAI
- Pengajuan dari mobile muncul di dashboard BAAK web dengan data yang sama seperti pengajuan dari web.
- Isian tidak valid ditolak di klien dan, bila lolos, ditolak server dengan pesan yang tampil di field yang tepat.
```

**Verifikasi:** `SELECT` pada tabel `documents` untuk pengajuan baru; screenshot dashboard BAAK web yang menampilkan pengajuan tersebut.

---

## Task 11.2: Daftar pengajuan + detail dengan timeline status

- [x] Selesai

**Prompt:**

```text
TUGAS
1. Daftar pengajuan milik mahasiswa (endpoint yang sudah ada): kartu berisi jenis surat, tanggal, dan badge status. Pull-to-refresh, paginasi/infinite scroll bila endpoint mendukung, dan EmptyView bila kosong.
2. Layar detail pengajuan:
   - data isian,
   - timeline status: Diajukan → Diverifikasi BAAK → Ditandatangani Kaprodi → Selesai,
   - jika web mengenal status ditolak/revisi, tampilkan juga lengkap dengan alasannya.
3. Peta status dari backend ke label Indonesia di satu tempat (constants), jangan di-hardcode di banyak layar. Status yang tidak dikenal ditampilkan apa adanya dan dicatat di Isu Terbuka.
4. Mahasiswa hanya boleh melihat dokumen miliknya. Pastikan backend menolak akses ke dokumen orang lain (403/404); jika belum, laporkan sebelum memperbaiki.

BATASAN
- Jangan memakai polling cepat; cukup refresh manual dan refresh saat layar fokus. Pembaruan otomatis dikerjakan lewat push di Sprint 12.

KRITERIA SELESAI
- Status di aplikasi cocok dengan status di DB dan di web setiap kali BAAK/Kaprodi memprosesnya.
- Mengganti id dokumen ke milik mahasiswa lain lewat curl ditolak.
```

**Verifikasi:** jalankan satu pengajuan penuh (mobile → BAAK web → Kaprodi web), screenshot tiap tahap, dan output `curl` untuk uji akses lintas pengguna.

---

## Task 11.3: Unduh dan bagikan PDF

- [x] Selesai

**Prompt:**

```text
TUGAS
1. Di detail pengajuan berstatus Selesai tampilkan tombol "Unduh PDF" dan "Bagikan".
2. Unduh dari endpoint PDF yang sudah ada dengan header Authorization, simpan di direktori cache aplikasi (expo-file-system), lalu buka/bagikan lewat expo-sharing (install dengan `npx expo install`). Gunakan API expo-file-system sesuai versi SDK yang terpasang; cek dokumentasi versi tersebut sebelum menulis kode.
3. Tampilkan progres/indikator saat mengunduh; tangani error (koneksi putus, 401 → refresh otomatis lewat API client, 404).
4. Bersihkan berkas cache lama (mis. saat logout).
5. Tombol disembunyikan atau dinonaktifkan untuk status selain Selesai.

BATASAN
- PDF tidak boleh tersimpan di lokasi publik tanpa aksi eksplisit pengguna.
- Jangan menaruh token di query string URL.

KRITERIA SELESAI
- PDF yang diunduh identik dengan versi dari web (bandingkan checksum SHA-256 file).
- File bisa dibuka di aplikasi PDF di HP dan QR di dalamnya bisa dipindai.
```

**Verifikasi:** `sha256sum` file dari web vs. file dari HP (salin via `adb pull` atau bagikan ke laptop); catat hasil keduanya.

---

## Task 11.4: Bukti keamanan dokumen (root hash dan hash per field)

- [x] Selesai

**Prompt:**

```text
KONTEKS
Kontribusi utama skripsi: bukti ketahanan terhadap perubahan per field. Setiap field kritis punya hash SHA-256 sendiri, digabung menjadi root hash (disimpan di documents.data_fields sebagai JSON). Tanda tangan RSA-2048, base64. Fitur ini harus terlihat jelas di aplikasi.

LANGKAH AWAL
Periksa endpoint detail dokumen yang ada: apakah sudah mengembalikan root hash, hash per field, algoritma, identitas penandatangan, dan waktu tanda tangan. Jika belum, tambahkan HANYA ke endpoint detail milik mahasiswa pemilik dokumen, tanpa mengubah format respons yang dipakai web (field tambahan saja).

TUGAS
1. Backend (jika perlu): sertakan di respons detail dokumen berstatus Selesai: rootHash, daftar { fieldName, hash }, algoritma hash, algoritma tanda tangan, nama/NIDN/role penandatangan, waktu tanda tangan. JANGAN menyertakan private key, kunci terenkripsi, atau data dari backend/keys/.
2. Mobile: bagian "Bukti Keamanan" di detail dokumen (hanya status Selesai):
   - ringkasan: algoritma, penandatangan, waktu,
   - root hash (terpotong, bisa diperluas) dengan tombol salin,
   - tabel per field: nama field, hash (terpotong, bisa diperluas, bisa disalin).
3. Teks penjelas singkat berbahasa Indonesia: "Setiap isian dokumen memiliki sidik jari (hash) sendiri. Perubahan sekecil apa pun pada satu isian akan terdeteksi saat verifikasi."

BATASAN
- Tampilkan nilai persis dari backend; klien tidak menghitung ulang hash.
- Jangan mengubah logika penandatanganan atau hashing yang sudah ada.

KRITERIA SELESAI
- Root hash dan hash per field di aplikasi sama persis dengan isi `documents.data_fields` di DB.
- Respons API tidak mengandung material kunci privat (cek dengan grep pada respons mentah).
```

**Verifikasi:** bandingkan nilai di layar dengan `SELECT data_fields FROM documents WHERE id = ...;`; tempel respons JSON mentah dan hasil pengecekan bahwa tidak ada kata "private" atau path `backend/keys/`.

---

## Definition of Done Sprint 11

- [x] Pengajuan dari mobile tampil di dashboard BAAK web
- [x] Daftar dan timeline status akurat, akses lintas pengguna ditolak (uji HP: 403; isu 403/404 di docs §11.4.9)
- [x] PDF terunduh identik dengan versi web (checksum sama)
- [x] Bukti keamanan tampil dan cocok dengan DB
- [x] `docs/sprint_11_verification.md` berisi bukti mentah
- [x] Semua task ter-commit

Status akhir: SEMUA TASK SELESAI, lulus uji HP oleh pemilik proyek
(lihat docs/sprint_11_verification.md §11.5 untuk tabel ringkasan dan isu
terbuka yang tidak mengubah backend).

## Catatan

- Jika agent mengklaim "semua fitur selesai", tetap minta bukti: output DB, curl, dan uji sendiri di HP.
- Pembaruan status otomatis (tanpa refresh manual) ditunda ke Sprint 12 lewat push notification.
