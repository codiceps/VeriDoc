# Sprint 8: Audit Log & Hardening

## Goal
Semua aksi sensitif di seluruh sistem tercatat di `audit_logs` secara lengkap. Keamanan diperkuat: RBAC divalidasi di setiap endpoint, input disanitasi, error handling konsisten, dan tidak ada kebocoran informasi sensitif.

## Prasyarat
- Sprint 4–7 selesai — seluruh modul fungsional sudah berjalan, perlu review keamanan menyeluruh

## Tasks

- [ ] Task 1: Backfill & standarisasi audit log — review semua endpoint approve/reject/forward/sign/login, pastikan setiap aksi sensitif mencatat `actor_id`, `action`, `target_type`, `target_id`, `metadata` (JSON opsional), `ip_address`, `created_at` ke tabel `audit_logs`. Buat utility function reusable `createAuditLog({...})`
- [ ] Task 2: RBAC validation hardening — audit setiap protected endpoint: pastikan middleware `authorize()` terpasang dengan role yang tepat, tidak ada endpoint sensitif yang hanya mengandalkan frontend routing untuk security, tambahkan test case untuk akses tidak sah
- [ ] Task 3: Input validation & sanitasi — gunakan `express-validator` atau Joi/Zod di setiap endpoint yang menerima input (create application, verify, approve, reject). Validasi: tipe data, panjang karakter, enum value, file type/ukuran upload. Sanitasi XSS. Pastikan error messages tidak mengungkap detail internal
- [ ] Task 4: Error handling & rate limiting — global error handler: pastikan tidak ada stack trace di response production, semua error punya kode HTTP sesuai standar. Tambahkan rate limiter (`express-rate-limit`) di endpoint publik (verifikasi) dan auth (login). Test error scenarios: 400, 401, 403, 404, 429, 500

## Acceptance Criteria

- [ ] Audit log berisi seluruh aksi: login, create application, forward, reject, approve, sign, download — dengan actor & timestamp yang benar
- [ ] Endpoint sensitif tanpa role yang tepat: 403
- [ ] Input invalid (tipe salah, field kosong, enum tidak dikenal): 400 dengan pesan error spesifik
- [ ] Stack trace tidak muncul di response API manapun
- [ ] Rate limiter: endpoint `/api/verify/:id` block setelah 30 request/menit dari IP sama — return 429
- [ ] File upload: hanya file dengan ekstensi yang diizinkan (PDF, JPG, PNG) dan max 5MB
- [ ] Tidak ada log yang menampilkan password, private key, atau token di console/response

## Referensi PRD
- FR-19: Audit log setiap perubahan status (siapa, kapan, aksi apa)
- NFR Keamanan: private key terenkripsi, tidak pernah via API
- NFR Auth: RBAC per endpoint
- NFR Auditability: setiap aksi sensitif tercatat
- Boundaries (bagian 8): validasi input, cek role, catat audit log
