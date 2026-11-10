# VeriDoc

Sistem Validasi Dokumen Akademik Berbasis Digital Signature.

## Prasyarat

- **Node.js** v18+ (development menggunakan v24.16.0)
- **PostgreSQL** 14+ (harus sudah running — koneksi database akan digunakan mulai Sprint 1 Task 2)

## Struktur Proyek

```
sivaliddoc/
├── backend/          Express + Prisma (CommonJS)
│   ├── prisma/       Schema Prisma (diisi di Sprint 1 Task 2)
│   └── src/
│       ├── routes/
│       ├── controllers/
│       ├── middleware/
│       └── config/
├── frontend/         React (Vite)
│   └── src/
│       ├── pages/
│       ├── components/
│       └── services/
├── mobile/           Expo (React Native + TypeScript) untuk role Mahasiswa
└── sprint/           Perencanaan sprint
```

## Cara Menjalankan

### Backend

```bash
cd backend
cp .env.example .env       # isi konfigurasi database & secret
npm run dev                # http://localhost:3001
```

### Frontend (web: BAAK & Kaprodi)

```bash
cd frontend
npm run dev                # http://localhost:5173
```

### Menjalankan aplikasi Android (mobile/)

Role **Mahasiswa** memakai aplikasi Android (Expo). BAAK dan Kaprodi tetap di web.

```bash
cd mobile
cp .env.example .env       # isi EXPO_PUBLIC_API_URL
npm install
npx expo start             # scan QR dengan Expo Go di HP Android
```

Syarat penting:

- **Backend harus listen di `0.0.0.0`**, bukan hanya `127.0.0.1`, agar bisa diakses dari HP. Docker Compose sudah memetakan `0.0.0.0:3001->3001`. Kalau menjalankan backend langsung di host, pastikan `app.listen` tidak dibatasi ke localhost dan Windows Firewall mengizinkan port 3001.
- **HP dan laptop harus di jaringan Wi-Fi yang sama.** Isi `EXPO_PUBLIC_API_URL=http://<IP-LAN-laptop>:3001/api` (HP fisik) atau `http://10.0.2.2:3001/api` (emulator Android).
- **Database yang dipakai backend Docker adalah PostgreSQL 15 di container `sivaliddoc-db`** (`db:5432` di dalam jaringan compose; di-host dipetakan ke `localhost:5434`), bukan PostgreSQL yang mungkin berjalan di host (`localhost:5432`, PG18 milik proyek lain). Migration terbaru (Sprint 9) baru diterapkan di PG15; lihat `docs/sprint_9_verification.md` bagian Isu Terbuka.
- **Port DB di host: `5434`.** Port `5432` dihost dipakai PostgreSQL native (PG18) dan port `5433` dipakai kontainer proyek lain (`journalix-db`), sehingga kontainer DB VeriDoc dipetakan `5434:5432`. Prisma yang dijalankan dari host memakai `DATABASE_URL=...localhost:5434/...` (lihat `backend/.env.example`); backend di dalam kontainer tetap memakai `db:5432`.

**Keputusan database (Sprint 9):** Database resmi untuk pengembangan dan demo adalah **PostgreSQL 15 di Docker (`db:5432` internal compose, host `localhost:5434`)**. Backend host (PG18) tidak dipakai; hentikan proses backend host saat menguji supaya `localhost:3001` tidak mengenai backend yang salah.

Panduan lengkap (struktur, penyimpanan token, refresh otomatis, layar uji): **[mobile/README.md](mobile/README.md)**.

## Keputusan Teknis

- **CommonJS** (`require`/`module.exports`) dipilih untuk backend karena menghindari kompleksitas ESM (perlu `.js` extension di import, `__dirname` workaround) — lebih sederhana untuk proyek skripsi.
- **Port backend**: 3001, **Port frontend**: 5173 (Vite default).

## Atribusi Aset
- Gambar latar belakang halaman Login (Modern University Library Interior) difoto oleh [Gabriel Sollmann](https://unsplash.com/@gabrielsollmann) di Unsplash (https://unsplash.com/photos/1568667256549-094345857637).
