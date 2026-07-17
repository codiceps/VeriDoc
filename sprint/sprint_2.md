# Sprint 2: Auth & RBAC

## Goal
Sistem autentikasi berbasis JWT (access + refresh token) berfungsi penuh. Setiap endpoint terproteksi bisa membaca identity & role pengguna, dan middleware RBAC memblokir akses yang tidak sesuai role.

## Prasyarat
- Sprint 1 selesai — tabel `users` sudah ada dengan data seed
- Library: `jsonwebtoken`, `bcryptjs`, `cookie-parser`

## Tasks

- [ ] Task 1: Endpoint `POST /api/auth/login` — validasi email + password (bcrypt), generate JWT access token (15-30 menit) + refresh token (7 hari), kembalikan token + data user (tanpa password)
- [ ] Task 2: Middleware JWT `authenticate` + RBAC `authorize(roles)` — `authenticate` memverifikasi token dari header `Authorization: Bearer <token>`, `authorize` mengecek apakah `req.user.role` termasuk dalam roles yang diizinkan; return 401/403 sesuai kasus
- [ ] Task 3: Endpoint `POST /api/auth/refresh` dan `POST /api/auth/logout` — refresh token menggunakan httpOnly cookie, logout dengan blacklist/invalidate refresh token
- [ ] Task 4: Frontend — halaman login + AuthContext (React Context API) untuk menyimpan token di memory, redirect berdasarkan role setelah login, axios interceptor untuk attach token otomatis dan handle 401

## Acceptance Criteria

- [ ] Login dengan kredensial benar → kembalikan access token + data user
- [ ] Login dengan password salah → 401 `Invalid credentials`
- [ ] Akses endpoint terproteksi tanpa token → 401 `Unauthorized`
- [ ] Akses endpoint tanpa role yang sesuai → 403 `Forbidden`
- [ ] Refresh token flow: access token expired → pakai refresh token → dapat access token baru
- [ ] Frontend: setelah login Kaprodi, redirect ke `/kaprodi/dashboard`; mahasiswa ke `/mahasiswa/dashboard`
- [ ] Token expired → axios interceptor otomatis redirect ke halaman login

## Referensi PRD
- FR-1: Mahasiswa dapat login (JWT-based auth)
- NFR Auth: JWT dengan expiry wajar + refresh token, RBAC per endpoint
- Bagian 2 (Aktor & Role) — definisi role Mahasiswa, BAAK, Kaprodi
