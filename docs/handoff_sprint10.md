# Handoff Sprint 10 → Sprint 11

Ditulis: akhir Sprint 10 (setelah commit `6d91a5f`). File ini untuk melanjutkan pekerjaan di sesi agent baru tanpa kehilangan konteks.

## Status repo

- Branch aktif: `feature/android-mobile` — **belum di-push**.
- Working tree bersih, semua task Sprint 10 ter-commit.
- Struktur: `backend/` (Express + Prisma 6, PostgreSQL 15 di Docker), `frontend/` (web BAAK & Kaprodi), `mobile/` (Expo SDK 58 + TypeScript + Expo Router, khusus role Mahasiswa), `docs/`, `sprint/`.

## Status Sprint 10 — SELESAI (lulus uji HP oleh pemilik proyek)

| Task | Isi | Commit |
|---|---|---|
| 10.1 | AuthContext (bootstrap refresh → /me, role mahasiswa saja, offline-safe) + layar login + logout | `c92002d` |
| 10.2 | Tab Beranda/Pengajuan/Notifikasi/Profil + route guard `Stack.Protected` | `d367cc7` |
| 10.3 | Layar profil (Nama/Email/Role, versi app, Keluar + dialog, pull-to-refresh) | `8f4b49d` |
| 10.4 | Komponen state umum (LoadingView/ErrorView/EmptyView/OfflineBanner), tema terpusat, `mapApiError` | `18f5325` |

Bukti mentah lengkap: `docs/sprint_10_verification.md` (termasuk hasil uji HP tiap task, analisis dua bug yang ditemukan lewat uji HP, dan daftar Isu Terbuka lintas task).

Dokumen lain yang penting dibaca saat lanjut: `docs/sprint_9_verification.md`, `mobile/README.md`, `sprint/sprint_10.md` (contoh format prompt per task).

## Bug penting yang pernah terjadi (pelajari agar tidak terulang)

1. **Loop `redirectTo` (Task 10.2):** `redirectTo` pada `Stack.Protected` dipakai saat guard **false**; jika menunjuk rute di dalam grup yang sedang diblokir guard yang sama → loop "Maximum update depth exceeded". Aturan: arahkan keluar grup, ke grup yang sedang aktif. (§10.2.9, fix `7ab05ba`)
2. **Banner offline tak terlihat (Task 10.4):** `OfflineBanner` sebagai sibling langsung `<Tabs>` tanpa pembungkus `View flex:1` → navigator menutupinya. Fix `00cbe71`. NetInfo sendiri bekerja normal di Expo Go (terbukti lewat panel diagnostik).

## Isu Terbuka lintas task

1. **NIM/program studi** belum ada di profil — tidak ada di model `User` maupun `GET /auth/me`; hanya di `documents.data_fields` per pengajuan. **Menunggu keputusan**; saran: tidak ditampilkan sampai diminta, opsi berikutnya endpoint turunan dari pengajuan terakhir.
2. **Deep link `veridoc://`** belum diuji di perangkat (butuh APK/standalone) — Sprint 13. Di Expo Go sudah diuji via `exp://` dan berjalan.
3. **Device token saat logout** (`DELETE /api/device-tokens`) ditunda ke Sprint 12 (token push belum ada).
4. **Badge notifikasi** belum dibuat — backend belum punya endpoint jumlah belum dibaca; web menghitung di klien; keputusan di sprint notifikasi.
5. **`mapApiError`** baru dipakai di Profil; layar lain menyusul saat memakai data nyata.
6. **Warna/spasi** Beranda, login, LogView masih hardcode (belum ditema).
7. **Risiko early-return root layout** saat `loading`/`bootstrapError`: deep link `exp://` terbukti baik; `veridoc://` di APK belum.
8. **`npm audit`** moderate vulnerabilities dari dependency template Expo + transitive (isu lama).
9. **Panel diagnostik NetInfo di `/dev`** dipertahankan (boleh dihapus belakangan).

## Lingkungan & kebiasaan kerja

- Backend live: Docker `sivaliddoc-backend` (port 3001, `0.0.0.0`), DB **PostgreSQL 15** container `sivaliddoc-db` (`db:5432`). **Keputusan resmi:** PG Docker yang dipakai; backend host (PG18, `localhost:5432`) tidak dipakai — matikan proses backend host saat menguji.
- Perubahan `backend/src` otomatis direload nodemon di container (mount `./backend/src`).
- Akun uji: `mahasiswa@test.com`, `mahasiswa2@test.com`, `baak@test.com`, `kaprodi@test.com` — password `password123`.
- Uji HP: Expo Go di HP fisik; `mobile/.env` → `EXPO_PUBLIC_API_URL=http://<IP-LAN-laptop>:3001/api` (gitignored; saat uji terakhir memakai `192.168.1.5`).
- `mobile/.expo/types` (typedRoutes) dihasilkan `expo start`/`expo export`; jalankan sekali sebelum `npx tsc --noEmit` pada clone baru.
- **Aturan kerja agent:** baca kode sebelum menulis; satu langkah satu waktu; bukti mentah (curl/psql/tsc/lint/export) bukan ringkasan; satu task = satu commit; jangan push tanpa perintah; jangan ubah backend/Docker/frontend kecuali diminta; Bahasa Indonesia untuk semua balasan/dokumen/komentar; jika ada keputusan yang belum disepakati → berhenti dan tanyakan.
- **Bahasa & gaya pesan error**: semua pesan pengguna dalam Bahasa Indonesia, tanpa stack trace/pesan mentah axios; gunakan `mapApiError` (`src/utils/apiError.ts`).
