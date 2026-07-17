# Sprint 7: Verifikasi Publik

## Goal
Siapa pun (tanpa login) dapat memverifikasi keaslian dokumen dengan memasukkan document ID atau data dari QR code. Sistem menampilkan status per-field (field mana yang valid, mana yang diubah) dan informasi sertifikat penandatangan.

## Prasyarat
- Sprint 6 selesai — minimal ada satu dokumen dengan status `SELESAI` berisi signature & field hashes

## Tasks

- [ ] Task 1: Endpoint publik `GET /api/verify/:documentId` — lookup dokumen, signature, certificate terkait. Kembalikan data lengkap tanpa batasan autentikasi (rate limiting ringan untuk hindari abuse)
- [ ] Task 2: Logika verifikasi per-field — recompute SHA-256 dari setiap field data saat ini → bandingkan dengan `field_hashes` yang tersimpan. Tentukan per-field: `"VALID"` (cocok), `"TIDAK_VALID"` (tidak cocok), atau `"TIDAK_DITEMUKAN"` (field baru)
- [ ] Task 3: Verifikasi root hash & sertifikat — recompute root hash dari field hashes saat ini, verifikasi signature menggunakan public key dari certificate (verify dengan `crypto.createVerify('RSA-SHA256')`), cek masa berlaku certificate (`valid_from` / `valid_until`)
- [ ] Task 4: Frontend halaman verifikasi publik — input manual document ID atau field untuk scan QR (manual paste), tampilkan tabel per-field (nama field + status hijau/merah), info sertifikat (issued to, valid until, status valid/expired), dan tombol "Verifikasi Dokumen Lain"

## Acceptance Criteria

- [ ] `GET /api/verify/:documentId` bisa diakses tanpa token/autentikasi
- [ ] Dokumen asli (belum diubah) → semua field `VALID`, root hash `VALID`, sertifikat `VALID`
- [ ] Dokumen yang dimodifikasi (satu karakter di field "Nama") → field tersebut `TIDAK_VALID`, root hash `TIDAK_VALID`, field lain tetap `VALID`
- [ ] Dokumen dengan sertifikat expired → tampilkan `EXPIRED` dengan tanggal expired
- [ ] Dokumen tidak ditemukan → 404 `Dokumen tidak ditemukan`
- [ ] Frontend: desain simple, mobile-friendly, warna hijau untuk valid, merah untuk tidak valid
- [ ] Rate limiter aktif (misal 30 request/menit per IP)

## Referensi PRD
- FR-20: Verifikasi via QR code / input document ID (tanpa login)
- FR-21: Hasil verifikasi per-field (bukan cuma valid/tidak)
- FR-22: Status sertifikat penandatangan (valid/expired)
