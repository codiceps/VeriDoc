# Sprint 5: Modul Kaprodi

## Goal
Kaprodi dapat melihat antrean permohonan yang sudah diverifikasi BAAK, menyetujui (memicu proses signing backend) atau menolak dengan alasan. Private key Kaprodi tidak pernah terekspos ke frontend.

## Prasyarat
- Sprint 4 selesai — ada data permohonan berstatus `PENDING_TTD`

## Tasks

- [ ] Task 1: Endpoint `GET /api/kaprodi/applications` — daftar permohonan status `PENDING_TTD` dengan detail mahasiswa, jenis surat, field data, dan catatan verifikasi BAAK
- [ ] Task 2: Endpoint `POST /api/kaprodi/applications/:id/approve` — verifikasi role Kaprodi, simpan approval ke audit_logs, panggil service signing (masih stub — akan diimplementasi di Sprint 6), ubah status menjadi `SELESAI` setelah signing sukses
- [ ] Task 3: Endpoint `POST /api/kaprodi/applications/:id/reject` — reject dengan reason wajib, ubah status ke `DITOLAK`, catat audit_log
- [ ] Task 4: Frontend — dashboard Kaprodi: tabel antrean, panel detail preview data surat, tombol Setujui & Tolak + modal konfirmasi/alasan

## Acceptance Criteria

- [ ] Kaprodi hanya melihat permohonan status `PENDING_TTD`
- [ ] Approve (Task 2) memanggil signing service → status berubah `SELESAI` (saat Sprint 6 signing service akan benar-benar generate PDF & signature)
- [ ] Private key Kaprodi: hanya diakses backend signing service, tidak dikirim via API response ke frontend
- [ ] Reject → status `DITOLAK` dengan reason, audit_log tercatat
- [ ] Frontend: tombol approve/reject hanya muncul untuk user dengan role Kaprodi
- [ ] Frontend: setelah approve, muncul indikator loading "Memproses tanda tangan..." sebelum redirect

## Referensi PRD
- FR-10: Lihat daftar permohonan PENDING_TTD
- FR-11: Setujui & picu proses tanda tangan digital
- FR-12: Tolak dengan alasan wajib
- FR-13: Private key Kaprodi tidak pernah diekspos ke frontend
