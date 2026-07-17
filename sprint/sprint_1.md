# Sprint 1: Foundation & Schema

## Goal
Proyek SiValidDoc sudah bisa dijalankan di lokal — Express server menyala, Prisma terkoneksi ke PostgreSQL, semua tabel inti sudah termigrasi, dan data seed siap untuk development.

## Prasyarat
- Node.js 18+, PostgreSQL 14+ terinstall
- Keputusan arsitektur: hash per-field disimpan sebagai JSON column di tabel `documents` (OQ-1). Revocation X.509 tidak diperlukan di MVP (cukup expiry date).

## Tasks

- [ ] Task 1: Init proyek — scaffold monorepo structure (backend Express + Prisma, frontend React), setup `package.json`, environment config, CORS, dan health-check endpoint `GET /api/health`
- [ ] Task 2: Definisikan Prisma schema — implementasi 6 tabel (`users`, `root_ca`, `certificates`, `documents`, `signatures`, `audit_logs`) lengkap dengan relasi, enum status/role, dan kolom JSON untuk field-level hash di `documents`
- [ ] Task 3: Generate migrasi awal + seed data — user untuk tiap role (mahasiswa, BAAK, Kaprodi), root CA self-signed, dan satu pasang certificate + private key terenkripsi untuk Kaprodi
- [ ] Task 4: Setup error-handling middleware & response wrapper — global error handler, standardized JSON response format, validasi environment variable di startup

## Acceptance Criteria

- [ ] `npx prisma migrate dev` sukses tanpa error — seluruh tabel terbuat di PostgreSQL
- [ ] Seed berjalan — minimal ada 1 user Mahasiswa, 1 BAAK, 1 Kaprodi + certificate terkait
- [ ] `GET /api/health` mengembalikan `{ "status": "ok", "db": "connected" }`
- [ ] Error handler mengembalikan format JSON konsisten: `{ "success": false, "message": "...", "errors": [...] }`
- [ ] Server crash dengan pesan jelas jika env var wajib (`DATABASE_URL`, `JWT_SECRET`, `ENCRYPTION_KEY`) tidak terisi

## Referensi PRD
- Data Model (bagian 7) — 6 tabel ERD
- Boundaries (bagian 8) — tidak boleh ubah schema tanpa diskusi
- Open Question 1 & 3 — keputusan sudah diambil
