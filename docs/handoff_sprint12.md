# Handoff Sprint 12 — Checkpoint Sesi (Sprint 9–11 selesai & ter-push; Task 12.0 Langkah 1 selesai)

> File checkpoint antar-konversi. Di sesi baru: baca ini, lalu ikuti alur
> "Langkah berikutnya" di bawah. Jangan hapus file ini sebelum Sprint 12 tuntas.

## Status repositori (commit `3d5f095`, branch `feature/android-mobile`)

- **Sprint 9–11 SELESAI**, semua task lulus uji HP oleh pemilik proyek
  (bukti: `docs/sprint_11_verification.md` §11.5 tabel ringkasan + DoD
  tercentang di `sprint/sprint_11.md`).
- **SEMUA PERUBAHAN SUDAH TER-PUSH** ke `origin/feature/android-mobile`
  (`3d5f095`), sinkron. Working tree bersih. Remote pindah ke
  `https://github.com/codiceps/VeriDoc.git` (redirect lama masih jalan;
  opsional `git remote set-url`).
- `sprint/sprint_12.md` (push notification + scan QR) dan
  `sprint/sprint_13.md` (uji, APK, BAB III) ada di repo.

## Status Task 12.0 (siapkan development build EAS) — Langkah 1 selesai

Rencana sudah ditulis dan **MENUNGGU 2 HAL dari pengguna:**
1. **Nilai `android.package`** (format `com.<nama>.veridoc`; contoh
   `com.budi.veridoc`) — WAJIB dari pengguna, tidak boleh dipilih agent.
2. **Persetujuan rencana** (ringkas):
   - (a) `npx expo install expo-dev-client` (BELUM terpasang);
   - (b) `eas.json` baru: profil `development` (developmentClient true,
     distribution internal, android buildType apk) + `preview` (APK) untuk
     Sprint 13 + `production` (aab);
   - (c) `app.json`: tambah `android.package` (dari pengguna) — `projectId`
     diisi `eas init` oleh pengguna (butuh akun Expo), bukan agent;
   - (d) perintah yang dijalankan PENGUNYA: `npx eas-cli --version`,
     `eas login`, `eas init`, `eas build --profile development --platform
     android`, pasang APK, `npx expo start --dev-client`;
   - (e) `.env` (EXPO_PUBLIC_API_URL) tetap dibaca Metro di dev-client sama
     seperti Expo Go; HP & laptop satu jaringan (atau `--tunnel`);
   - (f) scheme `veridoc://` tidak berubah; deep link `veridoc://` baru bisa
     diuji penuh via APK (isu terbuka Sprint 10 tertutup di sini);
   - (g) `__DEV__` tetap true di development build → rute `/dev` tetap ada
     (penting untuk Task push: lihat token dari LogView);
   - (h) risiko: kuota/antrean EAS, gagal build → fallback `--local` atau
     perbaiki config; Expo Go tetap dipakai untuk debug JS biasa.
- **Belum ada file diubah** untuk Task 12.0. Langkah 2 baru jalan SETELAH
  persetujuan + package. Hasil `expo install --check`, tsc, lint, export
  wajib dilampirkan; jangan jalankan `eas build` (butuh login pengguna).
- Panduan EAS langkah demi langkah (BELUM DIJALANKAN) ditulis di
  `docs/sprint_12_verification.md` (FILE BARU, belum ada) pada Langkah 2.
  Satu commit untuk Task 12.0. Jangan mulai Task 12.1 sebelum 12.0 selesai.

## Fakta teknis penting lintas task (baca sebelum menyentuh kode)

- **Backend:** `GET /api/applications/:id` kini (commit `febf4af`) mengembalikan
  `field_hashes` + `security{root_hash, hash_algorithm, signature_algorithm,
  signed_by, signed_at}` untuk pemilik + SELESAI, null selain itu. Deteksi
  dilarang: jangan tampilkan/commit pdf_path, signature_value, kunci, ENCRYPTION_KEY.
- **Isu terbuka tercatat (docs §11.4.9):** (a) lintas pengguna = 403
  (rekomendasi menyeragamkan 404 — belum diubah); (b) `pdf_path` masih di
  respons detail (keputusan ditunda); (c) endpoint daftar tanpa paginasi.
- **client.ts:** header default JSON, `X-Client-Type: mobile`, single-flight
  refresh, `_formDataFactory` untuk retry multipart, NO_REFRESH_PATHS
  login/refresh. arraybuffer untuk unduh PDF TERBUKTI (checksum sama).
- **Logika murni headless-able** (pola proyek): `src/utils/pengajuanFormLogic.ts`,
  `documentStatus.ts`, `pdfFile.ts`, `securityProof.ts` — pola uji: kompilasi
  tsc `--ignoreConfig --outDir .expo/headless2 --module commonjs`, patch
  `"@/..."` → `"../..."`, jalankan `.expo/headless2/test_*.cjs`.
- **Push notification (Sprint 12):** tabel `device_tokens` + POST/DELETE
  `/api/device-tokens` SUDAH ADA (platform "android"; format
  ExponentPushToken[...]). Expo Go TIDAK bisa push Android → development build
  wajib sebelum Task push. `docs/sprint_10_verification.md` mencatat isu
  deep link `veridoc://` menunggu APK (terjawab oleh 12.0).
- **Aturan tetap:** jangan restart/recreate Docker (seed ulang); jangan commit
  `backend/uploads/` & `backend/keys/` (cek git status, restore --staged,
  jangan hapus dari disk); jangan push tanpa izin; satu task = satu commit;
  bukti mentah tsc/lint/export; cek 0 karakter Mandarin; uji HP dicatat
  sebagai "dilakukan oleh pengguna"; HEMAT TOKEN (append docs, tail -n 40,
  diff --stat tanpa package-lock.json).

## Langkah berikutnya (urutan)

1. **Tunggu pengguna:** nilai `android.package` + persetujuan rencana 12.0 di
   atas → eksekusi Langkah 2 (ubah app.json/eas.json/package.json, jalankan
   pemeriksaan, tulis `docs/sprint_12_verification.md` baru, 1 commit).
2. Pengguna menjalankan alur EAS (login, init, build) → catat hasilnya di docs.
3. **Task 12.1 dst:** buka `sprint/sprint_12.md` dan ikuti; Langkah 1 tiap
   task = baca kode + tulis rencana + BERHENTI menunggu persetujuan.

## Perintah verifikasi rutin (dari mobile/)

```
npx tsc --noEmit
npx expo lint
npx expo export --platform android
```
