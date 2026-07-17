# Sprint 3: Modul Mahasiswa

## Goal
Mahasiswa dapat login, mengajukan permohonan surat (pilih jenis, isi data, upload syarat), melihat status permohonan secara real-time, dan mengunduh dokumen final (setelah Sprint 6 dokumen akan berisi QR & signature).

## Prasyarat
- Sprint 2 selesai — auth & RBAC berfungsi, mahasiswa bisa login
- Library: `multer` (file upload), `express-validator` (validasi input)
- Storage: folder `uploads/` untuk file syarat pendukung

## Tasks

- [ ] Task 1: Endpoint `POST /api/applications` + upload middleware — buat dokumen baru dengan data field terstruktur (jenis surat, nama, NIM, dll di-body) + upload file syarat (KTM, transkrip, dll), validasi field wajib per jenis surat
- [ ] Task 2: Endpoint `GET /api/applications` (list milik sendiri) dan `GET /api/applications/:id` (detail) — kembalikan status, data field, file syarat yang diupload, timestamp tiap status change
- [ ] Task 3: Endpoint `GET /api/applications/:id/download` — stream file PDF dokumen final (saat ini placeholder/sementara; setelah Sprint 6 berisi PDF signed + QR)
- [ ] Task 4: Frontend — halaman pengajuan surat (form dinamis per jenis surat + upload), halaman daftar status (dengan badge warna + alasan jika DITOLAK), dan tombol unduh jika status SELESAI

## Acceptance Criteria

- [ ] Mahasiswa bisa membuat permohonan Surat Aktif Kuliah dan SKL — data field berbeda sesuai jenis, tersimpan di kolom JSON `field_data`
- [ ] File syarat terupload dan bisa diakses (URL/file path)
- [ ] Status awal otomatis `PENDING_VERIFIKASI`
- [ ] Halaman daftar permohonan hanya menampilkan milik user yang login
- [ ] Unduh (Task 3) mengembalikan file walaupun status belum SELESAI (respons `{ success: false, message: "Dokumen belum tersedia" }` jika memang belum — atau placeholder PDF)
- [ ] Frontend: form menampilkan validasi error dari backend; progress bar indikator status (4 tahap)

## Referensi PRD
- FR-2: Ajukan permohonan surat (pilih jenis, isi data, upload syarat)
- FR-3: Lihat status permohonan real-time
- FR-4: Notifikasi perubahan status (in-app notification di halaman status)
- FR-5: Unduh dokumen final (endpoint disiapkan, PDF penuh menyusul Sprint 6)
