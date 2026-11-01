# Sprint 9: Backend Siap Mobile + Setup Proyek

**Tujuan:** Backend bisa dipakai klien Android tanpa mengubah perilaku web, dan proyek Expo (`mobile/`) siap dengan API client yang menangani token.

**Prasyarat:** Sprint 1–8 selesai (Sprint 8 dipakai untuk fitur lain). Backend (Node.js + Express, Prisma 6 + PostgreSQL) berjalan normal.

**Keputusan yang dipakai sprint ini:**
- Role Mahasiswa pindah ke Android (React Native + Expo). BAAK dan Kaprodi tetap di web.
- Refresh token mobile dikirim lewat body dan disimpan di SecureStore. Access token hanya di memori (sama seperti web).
- Web tetap memakai cookie httpOnly. Invalidasi tetap lewat `token_version`.

---

## Aturan Umum untuk Agent pi (berlaku di semua task)

```text
- Baca kode yang sudah ada sebelum menulis apa pun. Jangan menebak nama route, field, atau struktur folder; sesuaikan dengan implementasi saat ini.
- Perintah Prisma/Node dijalankan dari backend/. Perintah Expo dijalankan dari mobile/.
- Jangan mengubah perilaku web. Semua perubahan backend harus kompatibel mundur.
- Jangan klaim selesai tanpa bukti. Sertakan output mentah (curl, query DB, log), jangan diringkas.
- Satu task = satu commit dengan pesan yang jelas.
- Jangan pernah mencetak private key, token, atau secret ke log atau ke klien.
- Jika ada keputusan yang belum disepakati, berhenti dan tanyakan.
- Kerjakan satu langkah pada satu waktu. Jangan lompat ke task lain.
- Setelah mengubah kode, jalankan type-check/lint/test yang tersedia dan tampilkan hasilnya.
- Sprint 8 sudah dipakai untuk fitur lain. Jangan menimpa file, route, atau migration yang sudah ada; ikuti nomor migration terakhir.
```

---

## Task 9.1: Auth backend kompatibel mobile

- [ ] Selesai

**Prompt:**

```text
KONTEKS
Backend VeriDoc memakai JWT: access token singkat dan refresh token di cookie httpOnly, dengan invalidasi lewat kolom token_version. Aplikasi Android tidak bisa memakai cookie httpOnly secara andal, jadi refresh token harus bisa dikirim lewat body.

LANGKAH AWAL
Baca controller, route, dan middleware auth yang ada (login, refresh, logout, me). Ringkas dulu bagaimana alurnya bekerja sekarang sebelum mengubah apa pun.

TUGAS
1. Kenali klien mobile lewat header `X-Client-Type: mobile`.
2. Untuk klien mobile:
   - Login mengembalikan { accessToken, refreshToken, user } di body dan TIDAK mengirim Set-Cookie.
   - Refresh menerima { refreshToken } di body dan mengembalikan accessToken baru. Ikuti perilaku refresh web yang sudah ada (jangan menambah rotasi jika web belum memakainya).
   - Logout menginvalidasi refresh token mobile lewat mekanisme token_version yang sama.
3. Untuk klien web: perilaku HARUS identik seperti sebelumnya.
4. Validasi tambahan: pada jalur mobile, tolak login jika role pengguna bukan Mahasiswa dengan status 403 dan pesan Indonesia yang jelas.

BATASAN
- Jangan menambah library baru kecuali benar-benar perlu.
- Jangan mengubah struktur payload JWT yang sudah ada.
- Jangan mengubah skema database pada task ini.

KRITERIA SELESAI
- Login web tetap mengirim Set-Cookie. Login mobile tidak.
- Refresh mobile dengan token salah atau kedaluwarsa mengembalikan 401.
- Setelah token_version pengguna dinaikkan, refresh token lama ditolak.
- Login mobile dengan akun BAAK/Kaprodi mengembalikan 403.
```

**Verifikasi (tempel output mentah ke `docs/sprint_9_verification.md`):**
- `curl -i` login web: tampilkan header `Set-Cookie`.
- `curl -i` login mobile (dengan header): tampilkan body dan pastikan tidak ada `Set-Cookie`.
- `curl` refresh dengan token valid, token salah, dan setelah `token_version` dinaikkan.
- `curl` login mobile dengan akun BAAK.

---

## Task 9.2: Tabel `device_tokens` + endpoint registrasi push token

- [ ] Selesai

**Prompt:**

```text
KONTEKS
Notifikasi push akan memakai Expo Push. Backend perlu menyimpan token perangkat milik mahasiswa.

TUGAS
1. Tambahkan model Prisma `device_tokens`:
   - id (PK), user_id (FK ke users, onDelete Cascade),
   - token (string, UNIQUE), platform (string, default "android"),
   - created_at, updated_at.
   Tambahkan index pada user_id.
2. Buat migration lewat `npx prisma migrate dev` dari backend/, lalu `npx prisma generate` (ingat custom output ../generated/prisma).
3. Endpoint (butuh auth, hanya role Mahasiswa):
   - POST /api/device-tokens: body { token, platform }. Upsert berdasarkan token. Jika token sudah ada milik user lain, pindahkan kepemilikan ke user saat ini.
   - DELETE /api/device-tokens: body { token }. Hapus token milik user saat ini (dipanggil saat logout).
   Sesuaikan prefix route dengan konvensi yang sudah dipakai.
4. Validasi: token harus berformat `ExponentPushToken[...]`; selain itu 400.

BATASAN
- Ikuti gaya controller/route/middleware yang sudah ada.
- Jangan menyentuh tabel lain.

KRITERIA SELESAI
- Migration berhasil dan tabel muncul di PostgreSQL.
- POST dua kali dengan token sama tidak membuat baris ganda.
- DELETE menghapus baris yang benar dan tidak bisa menghapus token milik user lain.
- Akun non-Mahasiswa ditolak (403).
```

**Verifikasi:**
- Output `\d device_tokens` di psql dan `SELECT * FROM device_tokens;` sebelum dan sesudah tiap panggilan.
- `curl` POST (baru, duplikat, format salah) dan DELETE.

---

## Task 9.3: Inisialisasi proyek Expo + API client

- [ ] Selesai

**Prompt:**

```text
KONTEKS
Aplikasi Android untuk role Mahasiswa dibuat di folder mobile/ pada root repo (sejajar dengan backend/ dan frontend web). Memakai Expo (TypeScript) dengan Expo Router.

TUGAS
1. Buat proyek: `npx create-expo-app@latest mobile` (template TypeScript default dengan Expo Router). Bersihkan boilerplate yang tidak dipakai.
2. Install: axios, expo-secure-store (gunakan `npx expo install` untuk paket Expo).
3. Struktur folder di mobile/src/:
   - api/ (client.ts, auth.ts)
   - auth/ (tokenStorage.ts)
   - components/, constants/, utils/
4. Konfigurasi base URL lewat `EXPO_PUBLIC_API_URL` (.env, dan .env.example di-commit; .env masuk .gitignore). Dokumentasikan di README mobile: emulator Android memakai 10.0.2.2, perangkat fisik memakai IP LAN laptop, dan backend harus listen di 0.0.0.0.
5. tokenStorage.ts:
   - refresh token disimpan di SecureStore,
   - access token hanya di memori (variabel modul), tidak pernah ditulis ke disk.
6. client.ts (axios):
   - header `X-Client-Type: mobile` di semua request,
   - request interceptor menempelkan access token,
   - response interceptor: jika 401 pada request non-auth, panggil refresh SEKALI (single-flight: request paralel menunggu promise refresh yang sama), ulangi request asli; jika refresh gagal, hapus token dan emit event "session expired".
7. auth.ts: fungsi login, refresh, logout sesuai endpoint dari Task 9.1.

BATASAN
- Jangan menaruh UI/layar login di task ini (itu Sprint 10).
- Jangan menyimpan access token di SecureStore atau AsyncStorage.
- Tidak ada secret di repo.

KRITERIA SELESAI
- `npx expo start` berjalan tanpa error TypeScript.
- Skrip uji sederhana (boleh layar sementara) berhasil login ke backend lokal dan menampilkan data user.
- Skenario 401 → refresh → retry terbukti lewat log.
```

**Verifikasi:**
- Screenshot atau log: login sukses dari emulator/HP, lalu request terproteksi setelah access token sengaja dikedaluwarsakan (ubah masa berlaku sementara di backend) tetap sukses lewat refresh otomatis.
- Pastikan request paralel hanya memicu satu panggilan refresh (lihat log backend).

---

## Task 9.4: Verifikasi dan dokumentasi sprint

- [ ] Selesai

**Prompt:**

```text
TUGAS
1. Buat docs/sprint_9_verification.md berisi: daftar skenario uji Task 9.1–9.3, perintah yang dijalankan, dan OUTPUT MENTAH tiap perintah (bukan ringkasan).
2. Jalankan seluruh skenario dari awal pada database yang bersih (reset + seed jika perlu) dan catat hasilnya.
3. Perbarui README: cara menjalankan backend untuk klien mobile dan cara menjalankan mobile/.
4. Daftar apa pun yang belum berfungsi atau meragukan di bagian "Isu Terbuka".

KRITERIA SELESAI
- Semua skenario lulus, atau kegagalan dicatat jujur di Isu Terbuka.
- Tidak ada klaim "berhasil" tanpa output mentah.
```

---

## Definition of Done Sprint 9

- [ ] Login/refresh/logout mobile berfungsi, web tidak berubah
- [ ] Tabel `device_tokens` + endpoint berfungsi
- [ ] Proyek `mobile/` berjalan dan API client menangani refresh otomatis
- [ ] `docs/sprint_9_verification.md` berisi bukti mentah
- [ ] Semua task ter-commit

## Catatan

- Jika infrastruktur Docker dipakai, tetap database-only seperti keputusan sebelumnya.
- Mengubah masa berlaku access token untuk pengujian harus dikembalikan setelah selesai.
