# Sprint 13 — Uji End-to-End di Perangkat Nyata (Task 13.1)

Dokumen ini adalah **kerangka + perintah uji**. Belum ada skenario yang dijalankan
oleh agent. Semua status awal **"Belum diverifikasi di APK final"**. Aturan: hasil
"Lulus" HANYA bila ada bukti mentah dari pengguna (log, keluaran SQL/curl, screenshot).

## Konteks

| Item | Nilai |
|---|---|
| Perangkat | Satu HP fisik (Android) |
| Build | APK preview 28 Nov 2026, ukuran 126.005.622 byte (126 MB desimal = 120,2 MiB) |
| SHA-256 APK | 313494bafb5e7067097efb1037284e664db1f9654978756ac24b2a05a37036f5 |
| Cadangan USB | adb reverse lulus (dilakukan oleh pengguna) |
| Backend | `http://10.119.36.198:3001/api` (hotspot HP, cleartext) |
| Akun uji | `mahasiswa@test.com`, `baak@test.com`, akun Kaprodi, akun mahasiswa kedua (untuk skenario 12) |
| Jenis surat uji | **Surat Aktif Kuliah** untuk skenario 5–11 (bukan SKL; aturan penandatangan SKL akan berubah) |
| Shell | Windows PowerShell (`curl.exe`, `Select-String`, `Get-FileHash`) |
| Layar registrasi | **Tidak ada** layar registrasi akun mahasiswa di `mobile/src/app` (hanya login). Akun dibuat di luar aplikasi. |

## Tabel skenario

Kolom **Build yang diuji** = build tempat skenario dijalankan. Kolom **Bukti
pendukung (build lama)** = hasil Sprint 9–12 pada build lama (Expo Go/harness/dev
build) — dipakai sebagai pembanding saja, bukan pengganti bukti APK final.

| # | Skenario | Build yang diuji | Langkah | Hasil diharapkan | Hasil aktual | Bukti pendukung (build lama) | Status |
|---|---|---|---|---|---|---|---|
| 1 | Login benar/salah/akun non-Mahasiswa ditolak | APK preview 28 Nov 2026 | Login mahasiswa; ulangi sandi salah; login `baak@test.com` | Benar → masuk; salah → pesan; non-Mahasiswa → ditolak + pesan | — | Sprint 9 §9.1-8 (403, curl); Sprint 10 §10.4 (Expo Go/harness) | Belum diverifikasi di APK final |
| 2 | Access token kedaluwarsa → refresh otomatis | APK preview 28 Nov 2026 | Login, tunggu >15 menit, tarik-ke-bawah di Riwayat | Request berhasil lewat refresh otomatis, tanpa login ulang | — | Sprint 9 §9.3-4/5 (harness Node, counter=1); Sprint 10 §3 (log dev) | Belum diverifikasi di APK final |
| 3 | `token_version` dinaikkan → sesi berakhir | APK preview 28 Nov 2026 | Lanjut setelah #2: naikkan `token_version` via SQL (SELECT sebelum/sesudah) | **[Keterbatasan diketahui, bukan kegagalan]** Request tetap diterima sampai access token kedaluwarsa (maks ±15 menit, catat selisih waktu); sesudah itu refresh ditolak 401 dan aplikasi kembali ke login | — | Sprint 9 Isu#3 + §7a-d (curl: access token tetap berlaku, refresh lama 401) | Belum diverifikasi di APK final |
| 4 | Tutup paksa lalu buka → tetap login | APK preview 28 Nov 2026 | Login, tutup paksa, buka lagi | Tetap login tanpa memasukkan sandi | — | Sprint 10 §10.4.6 item 7 (Expo Go) | Belum diverifikasi di APK final |
| 5 | Ajukan dari HP → muncul di dashboard BAAK web | APK preview 28 Nov 2026 | Buat pengajuan Surat Aktif Kuliah dari HP → periksa dashboard BAAK web | Pengajuan tampil dengan data benar | — | Sprint 13 §13.2.7 (pengajuan + lampiran, Expo Go); Sprint 12 §12.1A | Belum diverifikasi di APK final |
| 6 | BAAK verifikasi (web) → push → status HP berubah | APK preview 28 Nov 2026 | Verifikasi di web BAAK → amati HP | Push masuk; status HP berubah | — | Sprint 12 §12.3#1 (log `status=VERIFY_FORWARD ... tiket ok=1`) | Belum diverifikasi di APK final |
| 7 | Kaprodi tanda tangan (web) → push → Selesai | APK preview 28 Nov 2026 | Tanda tangan di web Kaprodi → amati HP | Push masuk; status HP menjadi Selesai | — | Sprint 12 catatan (log `status=SIGN_APPROVE ... tiket ok=1`) | Belum diverifikasi di APK final |
| 8 | PDF HP vs web checksum SHA-256 sama | APK preview 28 Nov 2026 | "Simpan ke perangkat"; pindah ke laptop (USB/`adb pull`); bandingkan 3 hash | SHA-256 HP = unduhan web = berkas kontainer | — | Sprint 11 §11.3.6 (hash server = hash HP, Expo Go) | Belum diverifikasi di APK final |
| 9 | Bukti keamanan HP = `documents.data_fields` DB | APK preview 28 Nov 2026 | Bandingkan kartu "Bukti Keamanan" HP dengan isi `data_fields` | Semua nilai field cocok | — | Sprint 11 §11.4.2/§11.4.6 (curl + Expo Go, "data cocok dengan DB") | Belum diverifikasi di APK final |
| 10 | Scan QR PDF asli → valid, semua field cocok | APK preview 28 Nov 2026 | Pindai QR pada PDF (Surat Aktif Kuliah Selesai) | Terverifikasi, semua field cocok | — | Sprint 12 §12.2 skenario 1 + §12.3 ("12.2 LULUS") | Belum diverifikasi di APK final |
| 11 | Ubah satu field di DB → scan ulang → tidak valid | APK preview 28 Nov 2026 | Ubah field via SQL → pindai ulang (kembalikan data setelah uji) | Tidak valid; field yang berubah ditandai | — | Sprint 12 §12.2 skenario 2 (Expo Go) | Belum diverifikasi di APK final |
| 12 | Akses dokumen mahasiswa lain lewat curl → ditolak | APK preview 28 Nov 2026 | Akun A akses detail/download/lampiran dokumen milik B | 403 untuk ketiganya | — | Sprint 11 §11.4.2 (403 lintas pengguna, curl) | Belum diverifikasi di APK final |
| 13 | Respons API tidak memuat material kunci privat | APK preview 28 Nov 2026 | Grep respons detail, login, dan `/api/verify` | Tidak ada `private`/`signature_value`/`public_key`/`encryption`/`.pem` | — | Sprint 11 §11.4.2 (grep respons, curl) | Belum diverifikasi di APK final |
| 14 | Mode pesawat saat buka aplikasi → banner/error, tidak crash | APK preview 28 Nov 2026 | Aktifkan mode pesawat → buka aplikasi | OfflineBanner / ErrorView tampil; tidak crash | — | Sprint 10 §10.4.6 #1-2,7 + Isu#8 (Expo Go, lulus) | Belum diverifikasi di APK final |
| 15 | Jaringan putus saat unduh PDF → pesan jelas, bisa diulang | APK preview 28 Nov 2026 | Putus jaringan di tengah unduh PDF | Pesan error jelas; bisa dicoba lagi; tanpa berkas parsial | — | Sprint 11 §11.3.5#6 + §11.3.6 (Expo Go) | Belum diverifikasi di APK final |
| 16 | Izin notifikasi/kamera ditolak → aplikasi tetap jalan | APK preview 28 Nov 2026 | Tolak izin notifikasi dan izin kamera | Aplikasi tetap bisa dipakai; panel alternatif | — | Sprint 12 §12.3#5 (notifikasi) + §12.2 skenario 5 (kamera) | Belum diverifikasi di APK final |

## Perintah uji siap tempel (PowerShell)

Base URL: `$base = "http://10.119.36.198:3001/api"`.

### Ambil access token — login tanpa menaruh sandi di perintah (#1)

```powershell
$base = "http://10.119.36.198:3001/api"
$cred = Get-Credential -Message "Login akun uji (email + sandi)"
$body = @{ email = $cred.UserName; password = $cred.GetNetworkCredential().Password } | ConvertTo-Json
$login = Invoke-RestMethod -Uri "$base/auth/login" -Method Post -Body $body `
  -ContentType "application/json" -Headers @{ "X-Client-Type" = "mobile" }
$token = $login.data.accessToken   # kontrak dari backend/src/controllers/authController.js
```

### Skenario 2 — refresh otomatis di APK

`/dev` tidak tersedia di rilis. Langkah: login, tunggu **>15 menit**, lalu
tarik-ke-bawah di Riwayat. Harapan: data ter-refresh tanpa login ulang.
Catatan bukti: backend **tidak** mencatat endpoint `/auth/refresh` (dari kode
`authController.js`: tidak ada `console.log`; audit hanya `LOGIN_SUCCESS`, log
lain hanya `console.error` di `errorHandler.js`). Log `[app] ↻` hanya ada di
build dev. Maka: **bagian ini tidak dapat dibuktikan dari log backend**; bukti =
screenshot HP setelah tarik-ke-bawah masih menampilkan data (tidak kembali ke login).

### Skenario 3 — `token_version` dinaikkan (#3, lanjutan #2)

```powershell
docker exec sivaliddoc-db psql -U postgres -d sivaliddoc -c "SELECT email, token_version FROM users WHERE email='<email uji>';"
docker exec sivaliddoc-db psql -U postgres -d sivaliddoc -c "UPDATE users SET token_version = token_version + 1 WHERE email='<email uji>';"
docker exec sivaliddoc-db psql -U postgres -d sivaliddoc -c "SELECT email, token_version FROM users WHERE email='<email uji>';"
```

Harapan jujur: request **tetap diterima** sampai access token kedaluwarsa
(maks ±15 menit — catat waktu naik `token_version` dan waktu request ditolak).
Setelah itu `/auth/refresh` menjawab **401** dan aplikasi kembali ke login.
Tulis sebagai **keterbatasan yang diketahui**, bukan kegagalan.

### Skenario 8 — checksum SHA-256 (HP vs web vs kontainer)

```powershell
# 1) Di HP: "Simpan ke perangkat". Pindah ke laptop lewat USB, atau:
adb pull /sdcard/Download/<nama-file>.pdf .\pdf-hp.pdf
Get-FileHash .\pdf-hp.pdf -Algorithm SHA256

# 2) Unduh PDF yang sama dari web → hitung hash
Get-FileHash .\pdf-web.pdf -Algorithm SHA256

# 3) Hash berkas di kontainer (cari pdf_path dulu)
docker exec sivaliddoc-db psql -U postgres -d sivaliddoc -t -A -c "SELECT pdf_path FROM documents WHERE id='<ID>';"
docker exec sivaliddoc-backend sha256sum <pdf_path>
```

Ketiga nilai SHA-256 harus identik.

### Skenario 9 — bukti keamanan HP vs `documents.data_fields`

```powershell
docker exec sivaliddoc-db psql -U postgres -d sivaliddoc -t -A -c "SELECT data_fields FROM documents WHERE id='<ID>';"
```

Bandingkan tiap field JSON dengan yang tampil di kartu "Bukti Keamanan" HP
(screenshot).

### Skenario 12 — akses dokumen mahasiswa lain (akun A → dokumen B)

```powershell
# $tokenA dari login akun A (lihat bagian login). <ID_B> = dokumen milik akun B.
curl.exe -i -H "Authorization: Bearer $tokenA" "$base/applications/<ID_B>"
curl.exe -i -H "Authorization: Bearer $tokenA" "$base/applications/<ID_B>/download"
curl.exe -i -H "Authorization: Bearer $tokenA" "$base/applications/<ID_B>/files/<nama_file>"
```

Harapan: **403** untuk ketiganya (dari kode: `getFile` menolak mahasiswa bukan
pemilik; detail/download juga authorize mahasiswa + cek kepemilikan).

### Skenario 13 — respons API tanpa material kunci privat

```powershell
# a) Detail dokumen (dengan token)
curl.exe -s -H "Authorization: Bearer $token" "$base/applications/<ID>" |
  Select-String -Pattern "private|signature_value|public_key|encryption|\.pem"

# b) Respons login (tanpa token; pakai $login yang sudah diambil)
$login | ConvertTo-Json -Depth 6 |
  Select-String -Pattern "private|signature_value|public_key|encryption|\.pem"

# c) Endpoint verifikasi publik (tanpa auth)
curl.exe -s "$base/verify/<uuid>" |
  Select-String -Pattern "private|signature_value|public_key|encryption|\.pem"
```

Harapan: ketiganya **tidak menghasilkan baris** (grep kosong).
**Isu terbuka diketahui:** `pdf_path` masih ada di respons detail dokumen.

## Isu Terbuka (awal)

1. **Skenario 3 — keterbatasan diketahui.** `authenticate` tidak memeriksa
   `token_version` ke DB, jadi access token lama tetap berlaku sampai kedaluwarsa
   (15 menit). Sesi benar-benar berakhir saat refresh ditolak (opsi A, Sprint 9).
2. **Deviasi dari `sprint/sprint_13.md` — tanpa skrip seed.** Prompt Task 13.1
   meminta skrip seed data uji bersih. **Tidak dibuat**: menulis ke DB berisiko
   (menimpa/berinteraksi dengan data nyata) dan Prisma di kontainer bersifat
   runtime (hilang bila kontainer di-recreate tanpa rebuild). Opsi aman dipakai:
   akun uji yang sudah ada + dokumen contoh dibuat lewat alur aplikasi/web.
3. **`pdf_path` ada di respons detail dokumen** (material path server). Sudah
   dicatat sejak Sprint 11 sebagai field lama yang tidak ditampilkan UI; belum
   dihapus/diubah.
4. **Tidak ada uji dengan HP kedua.** Semua skenario hanya pada satu perangkat
   fisik; skenario multi-perangkat (mis. pindah akun di HP lain) tidak tercakup.
5. **Hasil pemeriksaan APK (manifest, oleh pengguna/asisten, bukan agent):**
   izin `SYSTEM_ALERT_WINDOW` tidak dibutuhkan (opsional `blockedPermissions`);
   `allowBackup=true`; `usesCleartextTraffic=true` hanya pada build preview.

## Cara mengisi hasil

1. Jalankan tiap skenario di APK preview.
2. Isi kolom **Hasil aktual** (Lulus/Gagal) dan **Bukti** dengan bukti mentah
   (tempel keluaran SQL/curl, screenshot, hash).
3. Ubah **Status** menjadi "Lulus (APK 28 Nov 2026)" hanya bila bukti mentah ada.
4. Kegagalan dicatat di Isu Terbuka + langkah reproduksi.
