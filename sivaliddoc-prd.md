# PRD: SiValidDoc — Sistem Validasi Dokumen Akademik Berbasis Digital Signature

**Status:** Draft v1
**Tipe dokumen:** Working doc untuk development (bukan lampiran formal skripsi)
**Terakhir diupdate:** 12 Juli 2026

---

## 1. Objective

SiValidDoc adalah sistem web untuk menerbitkan, mengesahkan, dan memverifikasi keabsahan dokumen akademik (surat) secara digital, menggunakan tanda tangan digital berbasis PKI (RSA-2048 + X.509 certificate) dan verifikasi publik via QR code.

**Masalah yang diselesaikan:** surat akademik konvensional (cap basah + tanda tangan manual) mudah dipalsukan dan sulit diverifikasi pihak ketiga (misal HRD perusahaan yang menerima surat aktif kuliah/SKL dari mahasiswa).

**Inovasi utama (kontribusi skripsi):** skema *per-field tamper-evidence* — setiap field kritis pada dokumen (nama, NIM, status, tanggal, dll) dihash secara individual, lalu digabung menjadi root hash (skema mirip Merkle tree) yang ditandatangani. Ini memungkinkan hasil verifikasi granular per-field, bukan cuma valid/tidak-valid biner.

**Target metrik sukses:** zero surat palsu yang lolos sebagai valid saat diverifikasi sistem.

**Jenis dokumen (scope MVP):**
1. Surat Aktif Kuliah
2. Surat Keterangan Lulus (SKL)

Kedua dokumen **digenerate oleh sistem** (bukan hasil scan), jadi seluruh isi dokumen sudah terstruktur sebagai data sebelum dirender jadi PDF — ini penting karena skema per-field hashing butuh field-field yang jelas & terpisah, bukan teks bebas.

---

## 2. Aktor & Role

| Aktor | Deskripsi | Wewenang |
|---|---|---|
| **Mahasiswa** | Pemohon surat | Login, ajukan permohonan surat, upload syarat pendukung, lihat status, unduh dokumen final |
| **Staf Akademik (BAAK)** | Verifikator awal / issuer administratif | Login, lihat antrean permohonan, cek kelengkapan syarat, teruskan ke Kaprodi/Dekan atau tolak dengan alasan |
| **Dekan / Kaprodi** | Penandatangan sah (signer) | Login, lihat antrean menunggu pengesahan, setujui & tandatangani digital (memicu proses signing di backend), tolak dengan alasan |
| **Sistem Backend** | Otomasi | Generate PDF, hitung hash per-field, hasilkan root hash, tandatangani dengan private key Kaprodi (custody terkelola), generate QR code, embed ke PDF, update status |
| **Verifikator Publik** | Pihak eksternal (HRD, instansi, dll) | **Tanpa login** — scan QR code atau input kode dokumen di halaman publik untuk cek keaslian & lihat hasil verifikasi per-field |

---

## 3. Alur Utama (User Flow)

```
Mahasiswa                Staf Akademik (BAAK)      Dekan/Kaprodi         Sistem Backend
    │                            │                        │                     │
    │──ajukan surat + upload────▶│                        │                     │
    │  status: PENDING_VERIFIKASI│                        │                     │
    │                            │                        │                     │
    │                            │──cek kelengkapan───────│                     │
    │                            │  valid? teruskan       │                     │
    │                            │  status: PENDING_TTD──▶│                     │
    │                            │                        │                     │
    │                            │                        │──setujui & TTD─────▶│
    │                            │                        │                     │
    │                            │                        │           generate PDF
    │                            │                        │           hash per-field
    │                            │                        │           buat root hash
    │                            │                        │           sign (RSA priv key Kaprodi)
    │                            │                        │           generate QR code
    │                            │                        │           embed ke PDF
    │                            │                        │           status: SELESAI
    │◀───────notifikasi + link unduh dokumen final─────────────────────────────│
    │  unduh PDF final           │                        │                     │
```

**Jalur reject:** BAAK atau Kaprodi bisa menolak di tahap masing-masing → status `DITOLAK` + alasan → notifikasi ke mahasiswa → mahasiswa bisa ajukan ulang.

---

## 4. Functional Requirements

### 4.1 Modul Mahasiswa
- FR-1: Mahasiswa dapat login (JWT-based auth)
- FR-2: Mahasiswa dapat mengajukan permohonan surat (pilih jenis surat, isi data, upload syarat jika diperlukan)
- FR-3: Mahasiswa dapat melihat status permohonan real-time (PENDING_VERIFIKASI → PENDING_TTD → SELESAI/DITOLAK)
- FR-4: Mahasiswa menerima notifikasi setiap perubahan status
- FR-5: Mahasiswa dapat mengunduh dokumen final (PDF + QR code tertanam)

### 4.2 Modul Staf Akademik (BAAK)
- FR-6: BAAK dapat melihat daftar permohonan berstatus PENDING_VERIFIKASI
- FR-7: BAAK dapat melihat detail & syarat yang diupload
- FR-8: BAAK dapat meneruskan permohonan ke Kaprodi/Dekan (ubah status → PENDING_TTD)
- FR-9: BAAK dapat menolak permohonan dengan alasan wajib diisi

### 4.3 Modul Dekan/Kaprodi
- FR-10: Kaprodi dapat melihat daftar permohonan berstatus PENDING_TTD
- FR-11: Kaprodi dapat menyetujui & memicu proses tanda tangan digital
- FR-12: Kaprodi dapat menolak dengan alasan wajib diisi
- FR-13: Private key Kaprodi tidak pernah diekspos ke frontend — proses signing terjadi di backend

### 4.4 Modul Sistem (Backend Otomatis)
- FR-14: Sistem generate PDF dari data terstruktur (bukan template statis dengan teks bebas)
- FR-15: Sistem menghitung hash (SHA-256) untuk tiap field kritis dokumen
- FR-16: Sistem menggabungkan hash per-field menjadi root hash (skema Merkle-like)
- FR-17: Sistem menandatangani root hash dengan private key RSA-2048 milik Kaprodi (sesuai X.509 cert yang terdaftar)
- FR-18: Sistem generate QR code berisi (minimal) document ID + signature reference, lalu embed ke PDF
- FR-19: Sistem menyimpan audit log untuk setiap perubahan status dokumen (siapa, kapan, aksi apa)

### 4.5 Modul Verifikasi Publik
- FR-20: Verifikator (tanpa login) dapat scan QR code atau input document ID di halaman publik
- FR-21: Sistem menampilkan hasil verifikasi **per-field** (bukan cuma valid/tidak): field mana yang cocok dengan hash asli, field mana yang terindikasi diubah
- FR-22: Sistem menampilkan status sertifikat penandatangan (valid/expired/revoked) berdasarkan X.509

---

## 5. Non-Functional Requirements

- **Keamanan:** private key Kaprodi disimpan terenkripsi di server (bukan di client), tidak pernah dikirim via API
- **Auth:** JWT dengan expiry wajar (misal access token 15-30 menit + refresh token), role-based access control (RBAC) per endpoint
- **Auditability:** setiap aksi sensitif (approve, sign, reject) tercatat di `audit_logs` dengan timestamp & actor ID
- **Availability verifikasi publik:** endpoint verifikasi harus bisa diakses tanpa autentikasi, response cepat (<2 detik)
- **Skalabilitas data:** desain schema harus mendukung penambahan jenis surat baru tanpa migrasi besar (opsional untuk masa depan, tidak wajib MVP)

---

## 6. Tech Stack

| Layer | Teknologi |
|---|---|
| Frontend | React.js |
| Backend | Node.js + Express.js |
| Database | PostgreSQL |
| ORM | Prisma |
| Auth | JWT |
| Kriptografi | RSA-2048, X.509 certificate, SHA-256 (hashing per-field) |
| QR Code | library QR generator (mis. `qrcode` npm package) — perlu dikonfirmasi |
| PDF generation | perlu dikonfirmasi (mis. `pdf-lib` atau `puppeteer`) |

---

## 7. Data Model (High-Level ERD)

Berdasarkan desain yang sudah ada, 6 tabel inti:

- `users` — akun (mahasiswa, staf BAAK, Kaprodi/Dekan), role
- `root_ca` — root certificate authority (self-signed, untuk institusi)
- `certificates` — X.509 certificate per penandatangan (Kaprodi), termasuk public key & masa berlaku
- `documents` — data surat: jenis, data field terstruktur, status, referensi ke signature
- `signatures` — root hash, signature value, referensi certificate yang dipakai
- `audit_logs` — jejak setiap perubahan status/aksi

**Catatan:** field-level hash (untuk skema tamper-evidence) perlu disimpan — apakah sebagai kolom JSON di `documents`, atau tabel terpisah `document_fields`? Ini masuk open question di bawah.

---

## 8. Boundaries

- **Selalu lakukan:** validasi input di setiap endpoint, hash SHA-256 untuk tiap field sebelum sign, cek role/permission di setiap aksi sensitif, catat ke audit_logs untuk aksi approve/reject/sign
- **Tanya dulu:** perubahan schema database, penambahan dependency baru, perubahan alur approval (mis. menambah tahap approval baru)
- **Jangan pernah:** expose private key Kaprodi ke frontend/API response, simpan private key tidak terenkripsi, izinkan verifikasi publik mengubah data dokumen

---

## 9. Success Criteria

- [ ] Mahasiswa bisa mengajukan surat dan melacak status end-to-end
- [ ] BAAK & Kaprodi bisa memproses permohonan sesuai alur (verifikasi → tanda tangan)
- [ ] Dokumen final memiliki QR code yang valid dan bisa diverifikasi publik tanpa login
- [ ] Hasil verifikasi menunjukkan status per-field (bukan cuma valid/invalid biner)
- [ ] Dokumen yang diubah satu karakter pun pada field manapun terdeteksi sebagai "field tidak valid" pada field tersebut secara spesifik
- [ ] Audit log mencatat seluruh aksi sensitif dengan actor & timestamp

---

## 10. Open Questions

1. **Struktur penyimpanan hash per-field** — kolom JSON di `documents` atau tabel terpisah `document_fields`? Ini akan pengaruh ke query performance & kompleksitas verifikasi.
2. **Custody private key Kaprodi** — disimpan di mana secara teknis (env var terenkripsi, KMS, HSM simulasi)? Untuk skripsi, pendekatan sederhana (encrypted at rest di DB/file) kemungkinan cukup, tapi perlu didokumentasikan alasan/batasannya di BAB III.
3. **Revocation X.509** — apakah MVP perlu mendukung pencabutan sertifikat (misal saat Kaprodi berganti)? Atau cukup expiry date saja untuk scope skripsi?
4. **Library PDF generation** — belum ditentukan (pdf-lib vs puppeteer vs lainnya) — pdf-lib lebih ringan & cocok untuk kontrol struktur field yang presisi (dibutuhkan untuk hashing per-field).
5. **Format QR code payload** — apa isinya persis? Cukup document ID + endpoint verifikasi, atau termasuk root hash juga (untuk verifikasi offline)?
6. **Refresh token JWT** — disimpan di mana (httpOnly cookie vs localStorage)? httpOnly cookie lebih aman, perlu dikonfirmasi sesuai constraint waktu pengerjaan.

---

## 11. Next Steps

Setelah PRD ini divalidasi, tahap berikutnya (mengikuti spec-driven-development):
1. **Plan** — breakdown komponen (auth, modul permohonan, modul signing, modul verifikasi publik) + urutan pengerjaan
2. **Tasks** — pecah jadi task per-modul dengan acceptance criteria
3. **Implement** — mulai dari skema database → auth → modul permohonan → modul signing → modul verifikasi publik
