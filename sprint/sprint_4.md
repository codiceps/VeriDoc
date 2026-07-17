# Sprint 4: Modul BAAK

## Goal
Staf BAAK dapat melihat antrean permohonan yang menunggu verifikasi, memeriksa kelengkapan data & syarat upload, lalu meneruskan ke Kaprodi atau menolak dengan alasan. Status perubahan tercatat.

## Prasyarat
- Sprint 3 selesai — minimal ada data permohonan berstatus `PENDING_VERIFIKASI` di database

## Tasks

- [ ] Task 1: Endpoint `GET /api/baak/applications` — daftar permohonan dengan filter status `PENDING_VERIFIKASI`, sortir by createdAt desc, tampilkan data mahasiswa + jenis surat + waktu pengajuan
- [ ] Task 2: Endpoint `GET /api/baak/applications/:id` — detail lengkap: field data dokumen, file syarat (accessible URL), riwayat status
- [ ] Task 3: Endpoint `POST /api/baak/applications/:id/verify` — body: `{ action: "forward" | "reject", reason?: string }`. Forward → ubah status ke `PENDING_TTD`, simpan ke audit_logs. Reject → ubah status ke `DITOLAK`, reason wajib diisi
- [ ] Task 4: Frontend — dashboard BAAK: tabel antrean dengan kolom nama/jenis/tanggal, panel detail (klik baris), tombol Teruskan & Tolak dengan modal konfirmasi + input alasan untuk tolak

## Acceptance Criteria

- [ ] BAAK hanya melihat permohonan status `PENDING_VERIFIKASI`
- [ ] Forward → status jadi `PENDING_TTD` → muncul di queue Kaprodi (Sprint 5)
- [ ] Reject tanpa reason → error 400 `"Alasan penolakan wajib diisi"`
- [ ] Reject → status jadi `DITOLAK` → mahasiswa lihat alasan di halaman status
- [ ] Setiap forward/reject tercatat di `audit_logs` dengan `actor_id`, `action`, `timestamp`, `document_id`
- [ ] Frontend: notifikasi sukses/gagal setelah aksi, tabel otomatis refresh

## Referensi PRD
- FR-6: Lihat daftar permohonan PENDING_VERIFIKASI
- FR-7: Lihat detail & syarat yang diupload
- FR-8: Teruskan ke Kaprodi (status → PENDING_TTD)
- FR-9: Tolak dengan alasan wajib
