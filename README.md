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
└── sprint/           Perencanaan sprint
```

## Cara Menjalankan

### Backend

```bash
cd backend
cp .env.example .env       # isi konfigurasi database & secret
npm run dev                # http://localhost:3001
```

### Frontend

```bash
cd frontend
npm run dev                # http://localhost:5173
```

## Keputusan Teknis

- **CommonJS** (`require`/`module.exports`) dipilih untuk backend karena menghindari kompleksitas ESM (perlu `.js` extension di import, `__dirname` workaround) — lebih sederhana untuk proyek skripsi.
- **Port backend**: 3001, **Port frontend**: 5173 (Vite default).

## Atribusi Aset
- Gambar latar belakang halaman Login (Modern University Library Interior) difoto oleh [Gabriel Sollmann](https://unsplash.com/@gabrielsollmann) di Unsplash (https://unsplash.com/photos/1568667256549-094345857637).
