# Handoff Sprint 11 — Checkpoint Sesi (Task 11.1 selesai, menunggu uji HP)

> File checkpoint antar-konversasi. Baca ini + `sprint/sprint_11.md` + akhir
> `docs/sprint_10_verification.md` di awal sesi baru. Jangan hapus/sebar sebelum
> Sprint 11 tuntas.

## Status saat checkpoint (commit `65832a9`, branch `feature/android-mobile`)

- **Task 11.1 SELESAI di sisi kode**, commit `65832a9`
  "feat(mobile): form pengajuan surat dengan lampiran (Task 11.1)".
  Working tree bersih; sinkron dengan origin (belum di-push, jangan push).
- **Uji HP (Expo Go) BELUM dijalankan** oleh pemilik proyek. Panduan 11 langkah
  di `docs/sprint_11_verification.md` §11.1.8 (berlabel "BELUM DIJALANKAN").
  Hasil nanti dicatat sebagai "dilakukan oleh pengguna", tanpa output buatan.
- Setelah uji HP: tuntaskan isu Content-Type multipart (lihat di bawah),
  centang `[x]` Task 11.1 di `sprint/sprint_11.md`, lalu lanjut Task 11.2.

## Yang dibangun di 11.1 (ringkas)

- `mobile/src/constants/applicationForm.ts` — skema field cermin
  `FIELD_SCHEMAS` backend + validasi klien. **File murni (tanpa import RN)**
  agar bisa diuji headless via `node` (pola uji: kompilasi dengan
  `npx tsc src/constants/applicationForm.ts --ignoreConfig --outDir .expo/headless
  --module commonjs --target es2020 --skipLibCheck`, lalu require). 28 asersi
  lulus saat checkpoint ini.
- `mobile/src/api/applications.ts` — `createApplication()` + factory FormData;
  field form-data SAMA web: `jenis_surat`, `data_fields` (string JSON),
  `syarat` (berulang). Timeout upload 60 detik.
- `mobile/src/app/(tabs)/pengajuan/` menggantikan `pengajuan.tsx`:
  `_layout.tsx` (Stack tanpa header), `index.tsx` (landing + EmptyView + tombol
  "Buat pengajuan baru"; jadi daftar di 11.2), `baru.tsx` (form 4 langkah:
  jenis → isian → lampiran → tinjau → sukses dengan ID + tombol "Buat pengajuan
  lain" / "Ke Beranda").
- `mobile/src/api/client.ts` **+12 baris saja**: properti opsional
  `_formDataFactory` di `RetriableConfig` + rebuild `config.data` sebelum retry.
  Single-flight refresh, dedupe `_authTokenUsed`, `NO_REFRESH_PATHS`,
  clearTokens saat penolakan server — tidak tersentuh.
- Dependency baru: `expo-document-picker@~58.0.4` (`npx expo install`,
  kompatibel Expo Go SDK 58). `copyToCacheDirectory: true`.

## Keputusan desain yang mengikat (jangan dilanggar di task lain)

1. **Paritas backend/web:** `semester` BUKAN field skl (hanya surat aktif);
   `instansi`/`contact`/`notes` disertakan sebagai opsional karena web
   mengirimnya dan PDF BAAK merender semua key `data_fields` kecuali
   `uploaded_files` (`signingService.js`, `keys = Object.keys(dataFields).sort()`).
2. **IPK:** backend memperlakukannya sebagai string TANPA validasi angka.
   Klien: normalisasi koma→titik + validasi 0.00–4.00 maks 2 desimal (lebih
   ketat dari server, tidak pernah longgar). Normalisasi hanya di klien.
3. **tanggal_lulus:** TextInput `YYYY-MM-DD` + validasi tanggal kalender
   (Date probe; `2026-13-45`, `2025-02-30` ditolak; kabisat diterima) + hint
   format. Setujuan pengguna di persetujuan rencana.
4. **Kegagalan kirim (tanpa idempotensi backend):** offline sejak awal → boleh
   coba lagi; request terkirim tapi tanpa respons → JANGAN tawarkan kirim ulang,
   tampilkan "Status pengiriman tidak pasti. Periksa daftar pengajuan sebelum
   mengirim ulang." (Koreksi F).
5. **Rute:** `/pengajuan` (landing) + `/pengajuan/baru` (form) di dalam stack
   tab; guard auth & OfflineBanner tidak berubah.
6. **Commit:** jangan pernah commit `backend/uploads/` dan `backend/keys/`;
   periksa `git status` sebelum commit, `git restore --staged <path>` bila
   perlu. Jangan hapus file dari disk.
7. **Pengajuan uji dibuat pengguna dari HP**, bukan dari harness/skrip.

## Isu terbuka 11.1 (lanjutan)

1. **Content-Type multipart BELUM TERBUKTI (Koreksi E):** dipakai opsi (1)
   `Content-Type: undefined` agar RN networking membuat boundary sendiri.
   Terbukti hanya bila berkas masuk `backend/uploads/` saat uji HP. Fallback:
   (2) set `'multipart/form-data'` eksplisit tanpa boundary → (3) `fetch`
   bawaan. Catat upaya mana yang final di docs.
2. Tombol "menuju detail pengajuan" di layar sukses → Task 11.2.
3. Normalisasi IPK hanya di klien (backend tidak memvalidasi rentang) —
   perubahan validator di luar scope.
4. `npm audit` moderate (dependency template Expo) — isu lama lintas sprint.

## Langkah berikutnya (urutan)

1. Pengguna uji HP sesuai `docs/sprint_11_verification.md` §11.1.8; catat
   hasil; selesaikan isu multipart bila berkas tidak sampai.
2. Centang Task 11.1 di `sprint/sprint_11.md` (commit kecil docs terpisah).
3. **Task 11.2** — daftar pengajuan + detail + timeline status. Mulai dengan
   Langkah 1 (baca kode, tulis rencana, BERHENTI menunggu persetujuan).
   Poin perhatian dari sprint_11.md: peta status Indonesia di satu tempat
   (constants), uji akses lintas pengguna via curl diperbolehkan (read-only),
   tanpa polling cepat; daftar memakai endpoint `GET /applications` yang sudah
   ada (respons: `{ documents: [...] }`, lihat `applicationController.list`).
4. Task 11.3 (unduh/bagikan PDF) → Task 11.4 (bukti keamanan hash).
5. DoD Sprint 11 + `docs/sprint_11_verification.md` lengkap.

## Perintah verifikasi rutin (mobile/)

```
npx tsc --noEmit
npx expo lint
npx expo export --platform android
```
Plus: cek 0 karakter Mandarin di file yang diubah, bukti mentah untuk setiap
klaim, satu task = satu commit.
