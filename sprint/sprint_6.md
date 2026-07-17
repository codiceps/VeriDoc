# Sprint 6: Backend Signing

## Goal
Sistem dapat generate PDF dari data terstruktur, menghitung hash SHA-256 per-field, menggabungkan jadi root hash (skema Merkle-like), menandatangani root hash dengan private key RSA-2048 milik Kaprodi, dan menghasilkan QR code yang tertanam di PDF.

## Prasyarat
- Sprint 5 selesai — approve action memanggil signing service
- OQ-4 (Library PDF): gunakan `pdf-lib` untuk kontrol field presisi
- OQ-5 (QR payload): document ID + verification endpoint URL
- Certificate & private key Kaprodi sudah ada dari seed data (Sprint 1)

## Tasks

- [ ] Task 1: Generate PDF dari data terstruktur — buat service yang membaca `field_data` (JSON) dari dokumen, layout PDF menggunakan `pdf-lib` dengan placeholder per-field yang presisi, simpan file ke `storage/pdfs/` dengan nama `{documentId}.pdf`
- [ ] Task 2: Hash per-field + root hash — untuk setiap field kritis di dokumen (nama, NIM, status, tanggal, dll), hitung SHA-256 → simpan array `{ fieldName, hash }` di kolom JSON `field_hashes` tabel `documents`. Gabung semua hash secara berurutan → hash lagi → root hash
- [ ] Task 3: Sign root hash dengan RSA-2048 — decrypt private key Kaprodi dari penyimpanan terenkripsi, sign root hash menggunakan `crypto.createSign('RSA-SHA256')`, simpan signature value + certificate reference ke tabel `signatures`
- [ ] Task 4: Generate & embed QR code — buat QR payload berisi `{ documentId, verifyUrl }` menggunakan library `qrcode`, embed QR image ke PDF (pojok kanan bawah), simpan PDF final, update status dokumen ke `SELESAI`

## Acceptance Criteria

- [ ] PDF tergenerate dengan field data yang sesuai — setiap field tercetak di posisi yang benar
- [ ] Array `field_hashes` di database berisi hash SHA-256 untuk setiap field kritis — jumlah field hash sesuai jumlah field di `field_data`
- [ ] Root hash = SHA-256 dari concatenation seluruh field hash
- [ ] Root hash berhasil ditandatangani → `signatures` table terisi: `document_id`, `root_hash`, `signature` (hex/base64), `certificate_id`, `signed_at`
- [ ] PDF final memiliki QR code yang bisa discan — berisi document ID + URL verifikasi yang benar
- [ ] Status dokumen berubah jadi `SELESAI`
- [ ] PDF bisa diunduh via endpoint `GET /api/applications/:id/download`

## Referensi PRD
- FR-14: Generate PDF dari data terstruktur
- FR-15: Hash SHA-256 per field kritis
- FR-16: Root hash (skema Merkle-like)
- FR-17: Sign root hash dengan private key RSA-2048 (X.509)
- FR-18: Generate QR code & embed ke PDF
