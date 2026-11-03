# Sprint 13: Pengujian, Build, dan Dokumentasi

**Tujuan:** Aplikasi Android teruji menyeluruh di perangkat nyata, bisa dibangun menjadi APK yang dapat dipasang, dan dokumen skripsi (BAB III) serta skenario demo sidang sudah menyesuaikan perubahan arsitektur.

**Prasyarat:** Sprint 9–12 selesai. Seluruh fitur Mahasiswa (login, pengajuan, status, unduh PDF, bukti keamanan, push, scan QR) berfungsi.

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

## Task 13.1: Uji end-to-end di perangkat nyata

- [ ] Selesai

**Prompt:**

```text
TUGAS
Buat docs/sprint_13_e2e.md berisi tabel skenario uji end-to-end beserta langkah, hasil yang diharapkan, hasil aktual (Lulus/Gagal), dan bukti mentah (log, query DB, curl, screenshot). Siapkan juga skrip seed untuk data uji yang bersih (mahasiswa, BAAK, Kaprodi, dan satu dokumen contoh).

SKENARIO
A. Autentikasi
 1. Login benar, login salah, akun non-Mahasiswa ditolak
 2. Access token kedaluwarsa → refresh otomatis → request berhasil
 3. token_version dinaikkan → sesi mobile berakhir dan kembali ke login
 4. Tutup paksa lalu buka → tetap login

B. Alur utama
 5. Mahasiswa mengajukan dari HP → muncul di dashboard BAAK web
 6. BAAK verifikasi (web) → push masuk → status di HP berubah
 7. Kaprodi tanda tangan (web) → push masuk → status Selesai
 8. Unduh PDF di HP → checksum SHA-256 sama dengan versi web
 9. Bukti keamanan di HP sama dengan documents.data_fields di DB

C. Verifikasi dan keamanan
10. Scan QR pada PDF asli → valid, semua field cocok
11. Ubah satu field di DB → scan ulang → tidak valid, field yang berubah ditandai (kembalikan data setelah uji)
12. Akses dokumen mahasiswa lain lewat curl → ditolak
13. Respons API tidak memuat material kunci privat

D. Ketahanan
14. Mode pesawat saat membuka aplikasi → OfflineBanner dan ErrorView tampil, tidak crash
15. Jaringan putus saat mengunduh PDF → pesan error jelas, bisa dicoba lagi
16. Izin notifikasi/kamera ditolak → aplikasi tetap bisa dipakai

ATURAN
- Setiap hasil "Lulus" harus punya bukti mentah. Tanpa bukti, tandai "Belum diverifikasi".
- Kegagalan dicatat jujur di bagian "Isu Terbuka" dengan langkah reproduksi.
- Perbaiki bug yang ditemukan hanya jika kecil dan jelas; selain itu catat dan tanyakan.
```

**Verifikasi:** uji sendiri tiap skenario di HP asli; jangan hanya mengandalkan laporan agent.

---

## Task 13.2: Build APK dengan EAS

- [ ] Selesai

**Prompt:**

```text
KONTEKS
Aplikasi perlu bisa dipasang di HP (sideload) untuk demo sidang tanpa Expo Go atau development client.

TUGAS
1. app.json / app.config: isi name, slug, version, android.package (format com.<nama>.veridoc; tanyakan dulu jika belum ada kesepakatan), ikon, splash, dan izin yang benar-benar dipakai (kamera, notifikasi, internet).
2. eas.json: tambahkan profil "preview" dengan distribution internal dan android.buildType "apk", serta variabel EXPO_PUBLIC_API_URL yang menunjuk ke backend yang bisa dijangkau saat demo.
3. Perhatikan lalu lintas HTTP: build rilis Android memblokir cleartext (http://) secara default. Pilih salah satu dan jelaskan alasannya:
   a. backend diakses lewat HTTPS (hosting atau tunnel), atau
   b. aktifkan usesCleartextTraffic lewat expo-build-properties khusus profil preview (hanya untuk demo, bukan produksi).
4. Jalankan `eas build --profile preview --platform android`, unduh APK, pasang di HP fisik, dan ulangi skenario inti (login, pengajuan, push, unduh PDF, scan QR) pada build tersebut.
5. Dokumentasikan langkah build, versi SDK, dan alamat backend di docs/build_android.md.

BATASAN
- Jangan meng-commit keystore atau secret. Biarkan EAS mengelola kredensial penandatanganan.
- Jangan mengarahkan APK ke alamat localhost.

KRITERIA SELESAI
- APK terpasang dan berjalan di HP tanpa kabel/dev server.
- Push notification dan scan QR berfungsi pada APK (bukan hanya di development build).
- Backend dapat dijangkau dari jaringan yang akan dipakai saat demo.
```

**Verifikasi:** screenshot HP dengan APK terpasang, log backend yang menunjukkan request dari APK, dan catatan ukuran/versi APK.

---

## Task 13.3: Revisi BAB III dan dokumentasi arsitektur

- [ ] Selesai

**Prompt:**

```text
KONTEKS
Perubahan: role Mahasiswa kini diakses lewat aplikasi Android (React Native + Expo); BAAK dan Kaprodi tetap di web. Penulisan skripsi mengikuti Panduan TA/Skripsi STMIK IKMI 2026/2027 (bukan template lain) untuk aturan format.

TUGAS
Siapkan bahan revisi BAB III dalam file docs/bab3_revisi_mobile.md. Gunakan kode sumber dan dokumen proyek yang ada sebagai acuan, bukan asumsi.

1. Arsitektur sistem: jelaskan komponen baru (klien mobile) berdampingan dengan web, backend Node.js + Express, PostgreSQL + Prisma. Sertakan diagram dalam PlantUML.
2. Use case: perbarui aktor Mahasiswa (mengakses melalui aplikasi Android) tanpa mengubah aktor lain; sertakan diagram PlantUML.
3. Diagram activity/sequence untuk alur baru: login mobile (refresh token via SecureStore), pengajuan, push notification, dan scan QR verifikasi.
4. ERD: tambahkan device_tokens (sekarang tujuh tabel: users, root_ca, certificates, documents, signatures, audit_logs, device_tokens) beserta relasinya; sertakan diagram dan deskripsi kolom.
5. Keputusan desain beserta alasan akademis singkat:
   - refresh token di SecureStore (bukan cookie) dan access token hanya di memori,
   - Expo Push untuk mobile dan SSE tetap untuk web,
   - verifikasi tetap dilakukan backend; klien hanya menampilkan.
6. Tandai bagian yang perlu dipastikan manual (nama field, istilah, nomor gambar) dengan penanda [PERIKSA].

BATASAN
- Jangan mengarang referensi atau sitasi. Jika butuh referensi (mis. praktik penyimpanan token di mobile), beri tanda [CARI REFERENSI] dan jangan menuliskan sumber fiktif.
- Jangan memakai istilah AES untuk konteks tanda tangan; tanda tangan memakai RSA-2048 dengan hash SHA-256.
- Gunakan istilah peran yang benar: Mahasiswa, BAAK, Kaprodi.

KRITERIA SELESAI
- Semua diagram konsisten satu sama lain dan dengan kode (periksa ERD terhadap schema.prisma).
- Tidak ada referensi yang tidak bisa diverifikasi.
```

**Verifikasi:** cocokkan ERD dengan `schema.prisma`, render PlantUML dan periksa tiap aktor/relasi, lalu sesuaikan format penulisan dengan Panduan TA/Skripsi STMIK IKMI 2026/2027. Konsultasikan perubahan ruang lingkup dengan dosen pembimbing.

---

## Task 13.4: Skenario demo sidang

- [ ] Selesai

**Prompt:**

```text
TUGAS
Buat docs/demo_sidang.md berisi:

1. Skenario demo ±10 menit, langkah demi langkah, dengan data seed yang sudah disiapkan:
   - Mahasiswa mengajukan surat dari aplikasi Android
   - BAAK memverifikasi (web)
   - Kaprodi menandatangani (web)
   - Push masuk di HP, mahasiswa mengunduh PDF
   - Tampilkan bukti keamanan (root hash dan hash per field)
   - Pindai QR → hasil verifikasi valid
   - Demonstrasi pembuktian: satu field diubah → verifikasi menandai field itu
2. Daftar persiapan (checklist H-1): baterai/charger HP, koneksi internet cadangan, APK cadangan, backend dan DB berjalan, data seed di-reset, akun uji siap.
3. Rencana cadangan: video rekaman demo penuh dan screenshot tiap tahap bila jaringan atau perangkat bermasalah.
4. Daftar antisipasi pertanyaan penguji beserta kerangka jawaban singkat:
   - Mengapa hanya role Mahasiswa yang dipindah ke Android?
   - Bagaimana keamanan token di perangkat mobile?
   - Mengapa push notification, bukan SSE, di mobile?
   - Apa yang terjadi jika perangkat hilang?
   - Mengapa verifikasi dilakukan di backend, bukan di aplikasi?
   - Bagaimana kunci privat penandatangan dilindungi?
   Jawaban harus berdasar implementasi nyata proyek; tandai [PERIKSA] bila ragu.

BATASAN
- Jangan menyebut fitur yang belum ada di aplikasi.
```

---

## Definition of Done Sprint 13

- [ ] `docs/sprint_13_e2e.md`: semua skenario terisi dengan bukti mentah
- [ ] APK preview terpasang dan berjalan di HP fisik
- [ ] Bahan revisi BAB III (diagram dan ERD tujuh tabel) konsisten dengan kode
- [ ] Skenario demo, checklist H-1, dan rencana cadangan siap
- [ ] Semua task ter-commit

## Catatan

- Sebelum sidang, jalankan ulang seluruh skenario E2E pada build APK final.
- Pastikan data uji yang diubah selama pengujian (mis. skenario field dimodifikasi) sudah dikembalikan.
- Bila ada isu terbuka yang tersisa, putuskan mana yang diperbaiki dan mana yang dicantumkan sebagai batasan penelitian.
