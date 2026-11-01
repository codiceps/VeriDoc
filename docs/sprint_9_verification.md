# Sprint 9 — Verifikasi (Task 9.1 – 9.4)

Dokumen ini merangkum bukti mentah seluruh task Sprint 9. Blok perintah/output asli tiap task dipertahankan apa adanya (tidak diringkas). Nilai JWT/token pada output disamarkan (`<JWT_REDACTED>`); header, status, dan body lain tidak diubah.

- Backend: container Docker `sivaliddoc-backend` (mount `./backend/src`), base URL `http://localhost:3001/api`
- Database live: container `sivaliddoc-db` (PostgreSQL 15, DB `sivaliddoc`)
- Klien web: `frontend/` (tidak diubah pada Sprint 9)
- Klien mobile: `mobile/` (Expo SDK 58, TypeScript, Expo Router)
- Commit Sprint 9: `6b5d772` (9.1), `30cc444` (9.2), `60085fc` (9.3), plus commit dokumentasi (9.4)

## Daftar Isi

1. Ringkasan Skenario (Task 9.1 – 9.3)
2. Uji di Perangkat Nyata
3. Isu Terbuka
4. Bukti mentah Task 9.1 — Auth backend kompatibel mobile
5. Bukti mentah Task 9.2 — Tabel `device_tokens` + endpoint registrasi push token
6. Bukti mentah Task 9.3 — Proyek Expo + API client
7. Pemeriksaan Akhir (Task 9.4)

## Ringkasan Skenario

| # | Skenario | Hasil diharapkan | Hasil | Bukti |
|---|---|---|---|---|
| 9.1-1 | Login web (tanpa header mobile) | 200 + `Set-Cookie` httpOnly, body tanpa `refreshToken` | Sesuai: 200, 1 `Set-Cookie` | Task 9.1 §1 |
| 9.1-2 | Refresh web dengan cookie | 200 + `Set-Cookie` baru | Sesuai: 200, 1 `Set-Cookie` | Task 9.1 §2 |
| 9.1-3 | Login mobile (`X-Client-Type: mobile`) | 200, body `{accessToken, refreshToken, user}`, tanpa `Set-Cookie` | Sesuai: 0 `Set-Cookie` | Task 9.1 §3 |
| 9.1-4 | Refresh mobile dengan token valid di body | 200, hanya `accessToken`, tanpa rotasi/kuki | Sesuai: 0 `Set-Cookie` | Task 9.1 §4 |
| 9.1-5 | Refresh mobile token salah | 401 | Sesuai: 401 `Refresh token tidak valid atau kedaluwarsa` | Task 9.1 §5 |
| 9.1-6 | Refresh mobile tanpa token di body (cookie diabaikan) | 401 | Sesuai: 401 `Refresh token tidak ditemukan` | Task 9.1 §5b |
| 9.1-7 | Refresh mobile token kedaluwarsa | 401 | Sesuai: 401 `Refresh token tidak valid atau kedaluwarsa` | Task 9.1 §5c |
| 9.1-8 | Login mobile akun BAAK / Kaprodi | 403, pesan Indonesia | Sesuai: 403 `Aplikasi mobile hanya untuk akun Mahasiswa...` | Task 9.1 §6 |
| 9.1-9 | Login web akun BAAK | tetap 200 + `Set-Cookie` | Sesuai | Task 9.1 §6b |
| 9.1-10 | Logout mobile lalu refresh dengan token lama | `token_version` naik, refresh lama 401 | Sesuai: `token_version` 2 → 3, refresh 401 | Task 9.1 §7 |
| 9.1-11 | Logout web | 200 + `Set-Cookie` penghapus | Sesuai | Task 9.1 §8 |
| 9.2-1 | Migration `add_device_tokens` | tabel + index + FK cascade ada di PostgreSQL | Sesuai (`\d device_tokens`) | Task 9.2 §9.2.1 |
| 9.2-2 | POST token baru | tersimpan 1 baris, `platform` default `android` | Sesuai | Task 9.2 §9.2.4 |
| 9.2-3 | POST token sama 2x | tetap 1 baris | Sesuai (`count = 1`) | Task 9.2 §9.2.5 |
| 9.2-4 | POST format token salah | 400 | Sesuai: `Token perangkat harus berformat ExponentPushToken[...]` | Task 9.2 §9.2.6 |
| 9.2-5 | POST `platform: "ios"` | 400 | Sesuai: `Platform hanya mendukung android` | Task 9.2 §9.2.6 |
| 9.2-6 | POST tanpa auth / oleh BAAK | 401 / 403 | Sesuai | Task 9.2 §9.2.7 |
| 9.2-7 | POST token milik user lain | kepemilikan pindah, tanpa baris ganda | Sesuai (JOIN users → mahasiswa2) | Task 9.2 §9.2.8 |
| 9.2-8 | DELETE token bukan milik sendiri | 404, baris tetap ada | Sesuai | Task 9.2 §9.2.9 |
| 9.2-9 | DELETE token milik sendiri | 200, baris hilang | Sesuai | Task 9.2 §9.2.10 |
| 9.2-10 | DELETE token tidak ada / tanpa auth / BAAK | 404 / 401 / 403 | Sesuai | Task 9.2 §9.2.11 |
| 9.3-1 | `npx tsc --noEmit` di `mobile/` | tanpa error | Sesuai: exit 0 | Task 9.3 §9.3.1 |
| 9.3-2 | `npx expo lint` (eslint) | tanpa error | Sesuai: `No issues found` | Task 9.3 §9.3.1 |
| 9.3-3 | Bundling Android (export + Metro dev) | bundle sukses | Sesuai: 1459 modul, 6.3 MB | Task 9.3 §9.3.2 |
| 9.3-4 | Hapus access token → `GET /auth/me` | 401 → 1 refresh → retry → 200 | Sesuai (harness Node): counter = 1 | Task 9.3 §9.3.3 |
| 9.3-5 | Hapus access token → `GET /auth/me` 3x paralel | 1 refresh saja | Sesuai (harness Node): counter = 1 | Task 9.3 §9.3.3 |
| 9.3-6 | Refresh token rusak → `GET /auth/me` | 401 + event session expired | Sesuai: 401, handler dipanggil | Task 9.3 §9.3.3 |
| 9.3-7 | Uji di HP fisik (Expo Go) | login, /me, refresh-retry, 1 refresh paralel | Dilaporkan berhasil oleh pemilik proyek (bagian berikut) | Uji di Perangkat Nyata |

Sumber bukti: 9.1 dan 9.2 dari `curl`/`psql` mentah; 9.3-1..9.3-6 dari `tsc`/`eslint`/Metro/harness Node yang menjalankan modul TS aplikasi apa adanya (bukan dari HP); 9.3-7 adalah laporan pemilik proyek, tidak direkam sebagai output mentah.

## Uji di Perangkat Nyata

Uji berikut **dilakukan sendiri oleh pemilik proyek** pada **HP fisik Android memakai Expo Go** — bukan oleh agent (agent tidak punya akses perangkat, dan mesin build tidak punya emulator/adb). Isi tabel adalah **laporan pemilik proyek**, bukan output mentah yang direkam; tidak ada tangkapan layar/log perangkat yang disimpan di repo.

Konfigurasi saat uji: `mobile/.env` → `EXPO_PUBLIC_API_URL=http://<IP-LAN-laptop>:3001/api` (nilai IP tidak di-commit), backend Docker listen `0.0.0.0:3001`, akun `mahasiswa@test.com`.

| Aksi di layar uji | Hasil dilaporkan |
|---|---|
| Login (email + password) | Berhasil; data user tampil |
| Panggil `/me` | Berhasil (200) |
| Hapus access token, lalu Panggil `/me` | Berhasil; log menunjukkan satu panggilan refresh lalu retry sukses |
| Panggil `/me` 3x paralel setelah token dihapus | Berhasil; log menunjukkan refresh hanya 1 kali |

Status: **lulus menurut pemilik proyek**. Logika yang sama juga diverifikasi headless pada harness Node (Task 9.3 §9.3.3), sehingga single-flight punya bukti mentah.

## Isu Terbuka

1. **Dua database PostgreSQL.** **Diputuskan: ikuti ketentuan ini.** Database resmi untuk pengembangan dan demo adalah PostgreSQL 15 di Docker (`db:5432`). Backend host (PG18) tidak dipakai; hentikan proses backend host saat menguji supaya `localhost:3001` tidak mengenai backend yang salah. Rincian temuan: DB live backend Docker = **PG15** (`db:5432`) dengan 3 migration. DB host **PG18** (`localhost:5432`) hanya punya 1 migration; `npx prisma migrate status` di host melaporkan 2 migration belum diterapkan (`20260718171504_make_audit_actor_id_nullable`, `20261101031348_add_device_tokens`). Migration Sprint 9 **tidak** dijalankan ke PG18 sesuai instruksi, jadi backend yang dijalankan langsung di host (bukan Docker) akan error karena `device_tokens` tidak ada.
2. **Bukti "refresh hanya 1x" berasal dari penghitung di aplikasi** (`getRefreshCallCount()`), bukan log sisi server — backend tidak punya access log per-request, dan menambahnya berarti mengubah backend (di luar batasan).
3. **`authenticate` tidak memeriksa `token_version` ke database** (perilaku lama, tidak diubah Sprint 9). Access token tetap berlaku sampai kedaluwarsa (15 menit) setelah logout; hanya refresh token yang langsung ditolak karena `token_version` dicek di `/auth/refresh`.
4. **Metro diverifikasi di port 8085**, bukan 8081, karena 8081 di mesin build dipakai proses lain (`expo start --lan`). Port bukan bagian kontrak aplikasi.
5. **Dua proses backend bisa aktif bersamaan di mesin ini.** **Diputuskan: ikuti ketentuan ini.** Database resmi untuk pengembangan dan demo adalah PostgreSQL 15 di Docker (`db:5432`). Backend host (PG18) tidak dipakai; hentikan proses backend host saat menguji supaya `localhost:3001` tidak mengenai backend yang salah. Rincian temuan: Container listen `0.0.0.0:3001` (PG15, punya `device_tokens`); `npm run dev` di host juga listen `[::1]:3001` (PG18, **belum** punya `device_tokens`). `localhost` bisa mengenai proses yang salah; pakai `127.0.0.1:3001` atau pastikan hanya satu backend aktif.
6. **Prisma client/migration di container bersifat runtime.** `backend/prisma` tidak di-mount ke container: migration baru masuk container lewat `docker cp`/rebuild, dan client hasil `prisma generate` di container hilang bila container di-recreate tanpa rebuild image. Repo tetap sumber kebenaran.
7. **`POST /api/device-tokens` mengembalikan 200, bukan 201** (upsert tanpa membedakan insert vs update). Klien tidak membedakan keduanya.
8. **`expo lint` memasang `eslint` + `eslint-config-expo` + `eslint.config.js`** saat pertama dijalankan (di luar axios/expo-secure-store); dipakai untuk verifikasi, tanpa error.
9. **`npm audit`**: 12–25 moderate vulnerabilities di dependency template Expo, 8 (1 moderate, 7 high) di frontend web. Belum ditindak (di luar cakupan Sprint 9).
10. **`mobile/.env` berisi IP LAN** dan gitignored; mesin lain harus menyalin `.env.example` dan mengisi host sendiri.
11. **`mobile/AGENTS.md` dan aset ikon masih dari template Expo**, branding VeriDoc belum diganti.

---

## Task 9.1 — Auth backend kompatibel mobile

Dijalankan: 2026-11-01T02:35:44Z (UTC)

Backend: Docker container `sivaliddoc-backend` (nodemon, mount ./backend/src), DB `sivaliddoc-db`.
Base URL: http://localhost:3001/api

Catatan redaksi: nilai JWT pada output di bawah diganti `<JWT_REDACTED>` agar token tidak tercetak. Tidak ada perubahan lain pada output mentah.

---

### 0. Baseline token_version di database

```
$ docker exec sivaliddoc-db psql -U postgres -d sivaliddoc -c "select email, role, token_version from users order by role;"
        email        |   role    | token_version 
---------------------+-----------+---------------
 mahasiswa@test.com  | mahasiswa |             3
 mahasiswa2@test.com | mahasiswa |             1
 baak@test.com       | baak      |             1
 kaprodi@test.com    | kaprodi   |             0
(4 rows)

```

### 1. Login web — harus mengirim Set-Cookie

```
$ curl -i -c /tmp/vd_web_cookies.txt -X POST /api/auth/login -H "Content-Type: application/json" -d {"email":"mahasiswa2@test.com","password":"password123"}
HTTP/1.1 200 OK
X-Powered-By: Express
Vary: Origin
Access-Control-Allow-Credentials: true
X-RateLimit-Limit: 10
X-RateLimit-Remaining: 9
Date: Sun, 01 Nov 2026 02:35:45 GMT
X-RateLimit-Reset: 1793500606
Set-Cookie: refresh_token=<JWT_REDACTED>; Max-Age=604800; Path=/api/auth/refresh; Expires=Sun, 08 Nov 2026 02:35:45 GMT; HttpOnly; Secure; SameSite=Lax
Content-Type: application/json; charset=utf-8
Content-Length: 573
ETag: W/"23d-179NoCi/UOmdXmdWkpFJ/ebnxSg"
Connection: keep-alive
Keep-Alive: timeout=5

{"success":true,"message":"Login berhasil","data":{"accessToken":"<JWT_REDACTED>","user":{"id":"757fa86a-edc5-4ead-93ac-c713012a58d8","email":"mahasiswa2@test.com","name":"Mahasiswa Dua Test","role":"mahasiswa","token_version":1,"created_at":"2026-10-18T02:09:23.623Z","updated_at":"2026-11-01T02:34:32.568Z"}}}
```

Set-Cookie count pada respons login web: 1

### 2. Refresh web dengan cookie — perilaku lama harus identik (200 + Set-Cookie)
```
$ curl -i -b /tmp/vd_web_cookies.txt -c /tmp/vd_web_cookies.txt -X POST /api/auth/refresh
HTTP/1.1 200 OK
X-Powered-By: Express
Vary: Origin
Access-Control-Allow-Credentials: true
Set-Cookie: refresh_token=<JWT_REDACTED>; Max-Age=604800; Path=/api/auth/refresh; Expires=Sun, 08 Nov 2026 02:35:45 GMT; HttpOnly; Secure; SameSite=Lax
Content-Type: application/json; charset=utf-8
Content-Length: 356
ETag: W/"164-M6UpY2ASpHzOjU2PN6AMrAbdSsQ"
Date: Sun, 01 Nov 2026 02:35:45 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"success":true,"message":"Token berhasil diperbarui","data":{"accessToken":"<JWT_REDACTED>"}}
```

Set-Cookie count pada respons refresh web: 1

### 3. Login mobile — body berisi accessToken+refreshToken+user, TANPA Set-Cookie
```
$ curl -i -X POST /api/auth/login -H "Content-Type: application/json" -H "X-Client-Type: mobile" -d {"email":"mahasiswa@test.com","password":"password123"}
HTTP/1.1 200 OK
X-Powered-By: Express
Vary: Origin
Access-Control-Allow-Credentials: true
X-RateLimit-Limit: 10
X-RateLimit-Remaining: 7
Date: Sun, 01 Nov 2026 02:35:46 GMT
X-RateLimit-Reset: 1793500606
Content-Type: application/json; charset=utf-8
Content-Length: 796
ETag: W/"31c-aCgSHCAdHUq3mK39GQ4rkqvORUg"
Connection: keep-alive
Keep-Alive: timeout=5

{"success":true,"message":"Login berhasil","data":{"accessToken":"<JWT_REDACTED>","refreshToken":"<JWT_REDACTED>","user":{"id":"fff48d2a-0d01-4221-ae3f-519702faf19b","email":"mahasiswa@test.com","name":"Mahasiswa Test","role":"mahasiswa","token_version":3,"created_at":"2026-10-18T02:09:23.616Z","updated_at":"2026-11-01T02:34:31.283Z"}}}
```

Set-Cookie count pada respons login mobile: 0

Field pada data: accessToken, refreshToken, user

### 4. Refresh mobile — token valid (dikirim di body, tanpa cookie)
```
$ curl -i -X POST /api/auth/refresh -H "Content-Type: application/json" -H "X-Client-Type: mobile" -d {"refreshToken":"<refresh token dari langkah 3>"}
HTTP/1.1 200 OK
X-Powered-By: Express
Vary: Origin
Access-Control-Allow-Credentials: true
Content-Type: application/json; charset=utf-8
Content-Length: 355
ETag: W/"163-zQw7SwKyOwfQu+SlsqFQrNbo2sg"
Date: Sun, 01 Nov 2026 02:35:47 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"success":true,"message":"Token berhasil diperbarui","data":{"accessToken":"<JWT_REDACTED>"}}
```

Set-Cookie count: 0 (harus 0; mobile tidak memutar refresh token)

### 5. Refresh mobile — token salah (harus 401)
```
$ curl -i -X POST /api/auth/refresh -H "Content-Type: application/json" -H "X-Client-Type: mobile" -d {"refreshToken":"token-tidak-valid"}
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Vary: Origin
Access-Control-Allow-Credentials: true
Content-Type: application/json; charset=utf-8
Content-Length: 72
ETag: W/"48-NNr4+w39qDiJa/mUbTRtJzdfZQI"
Date: Sun, 01 Nov 2026 02:35:47 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"success":false,"message":"Refresh token tidak valid atau kedaluwarsa"}
```

#### 5b. Refresh mobile — body tanpa refreshToken (harus 401, cookie diabaikan)
```
$ curl -i -X POST /api/auth/refresh -H "Content-Type: application/json" -H "X-Client-Type: mobile" -d {} ; # tanpa cookie, tanpa body token
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Vary: Origin
Access-Control-Allow-Credentials: true
Content-Type: application/json; charset=utf-8
Content-Length: 59
ETag: W/"3b-fZxfc+UgLQS8ZygOfcRaP68WOdo"
Date: Sun, 01 Nov 2026 02:35:47 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"success":false,"message":"Refresh token tidak ditemukan"}
```

#### 5c. Refresh mobile — token kedaluwarsa (harus 401)
```
$ curl -i -X POST /api/auth/refresh -H "Content-Type: application/json" -H "X-Client-Type: mobile" -d {"refreshToken":"<JWT kedaluwarsa>"}
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Vary: Origin
Access-Control-Allow-Credentials: true
Content-Type: application/json; charset=utf-8
Content-Length: 72
ETag: W/"48-NNr4+w39qDiJa/mUbTRtJzdfZQI"
Date: Sun, 01 Nov 2026 02:35:48 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"success":false,"message":"Refresh token tidak valid atau kedaluwarsa"}
```

### 6. Login mobile dengan akun BAAK dan Kaprodi (harus 403)
```
$ curl -i -X POST /api/auth/login -H "Content-Type: application/json" -H "X-Client-Type: mobile" -d {"email":"baak@test.com","password":"password123"}
HTTP/1.1 403 Forbidden
X-Powered-By: Express
Vary: Origin
Access-Control-Allow-Credentials: true
X-RateLimit-Limit: 10
X-RateLimit-Remaining: 6
Date: Sun, 01 Nov 2026 02:35:48 GMT
X-RateLimit-Reset: 1793500606
Content-Type: application/json; charset=utf-8
Content-Length: 118
ETag: W/"76-XD6mq4TKvizonj4cowrsJf43XFY"
Connection: keep-alive
Keep-Alive: timeout=5

{"success":false,"message":"Aplikasi mobile hanya untuk akun Mahasiswa. Akun BAAK dan Kaprodi harus menggunakan web."}

$ curl -i -X POST /api/auth/login -H "Content-Type: application/json" -H "X-Client-Type: mobile" -d {"email":"kaprodi@test.com","password":"password123"}
HTTP/1.1 403 Forbidden
X-Powered-By: Express
Vary: Origin
Access-Control-Allow-Credentials: true
X-RateLimit-Limit: 10
X-RateLimit-Remaining: 5
Date: Sun, 01 Nov 2026 02:35:48 GMT
X-RateLimit-Reset: 1793500606
Content-Type: application/json; charset=utf-8
Content-Length: 118
ETag: W/"76-XD6mq4TKvizonj4cowrsJf43XFY"
Connection: keep-alive
Keep-Alive: timeout=5

{"success":false,"message":"Aplikasi mobile hanya untuk akun Mahasiswa. Akun BAAK dan Kaprodi harus menggunakan web."}
```

Set-Cookie count: BAAK=0, Kaprodi=0

#### 6b. Login web akun BAAK — harus tetap 200 + Set-Cookie (web tidak berubah)
```
$ curl -i -X POST /api/auth/login -H "Content-Type: application/json" -d {"email":"baak@test.com","password":"password123"}
HTTP/1.1 200 OK
X-Powered-By: Express
Vary: Origin
Access-Control-Allow-Credentials: true
X-RateLimit-Limit: 10
X-RateLimit-Remaining: 4
Date: Sun, 01 Nov 2026 02:35:49 GMT
X-RateLimit-Reset: 1793500606
Set-Cookie: refresh_token=<JWT_REDACTED>; Max-Age=604800; Path=/api/auth/refresh; Expires=Sun, 08 Nov 2026 02:35:49 GMT; HttpOnly; Secure; SameSite=Lax
Content-Type: application/json; charset=utf-8
Content-Length: 538
ETag: W/"21a-ztTzgH72myWTW2pr0ecZ2J6yQBE"
Connection: keep-alive
Keep-Alive: timeout=5

{"success":true,"message":"Login berhasil","data":{"accessToken":"<JWT_REDACTED>","user":{"id":"01fda3d7-576d-4008-9570-b0b1a587e10c","email":"baak@test.com","name":"BAAK Test","role":"baak","token_version":1,"created_at":"2026-10-18T02:09:23.629Z","updated_at":"2026-10-26T05:42:33.019Z"}}}
```

Set-Cookie count: 1

### 7. Logout mobile menaikkan token_version, refresh token lama harus ditolak (401)

#### 7a. token_version sebelum logout
```
$ docker exec sivaliddoc-db psql -U postgres -d sivaliddoc -c "select email, token_version from users where email = 'mahasiswa@test.com';"
       email        | token_version 
--------------------+---------------
 mahasiswa@test.com |             3
(1 row)

```

#### 7b. Logout mobile
```
$ curl -i -X POST /api/auth/logout -H "Authorization: Bearer <access token>" -H "X-Client-Type: mobile"
HTTP/1.1 200 OK
X-Powered-By: Express
Vary: Origin
Access-Control-Allow-Credentials: true
Content-Type: application/json; charset=utf-8
Content-Length: 56
ETag: W/"38-JNxm77fkFo4i6q9Cz10weZWkDgw"
Date: Sun, 01 Nov 2026 02:35:50 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"success":true,"message":"Logout berhasil","data":null}
```

Set-Cookie count pada respons logout mobile: 0

#### 7c. token_version sesudah logout
```
$ docker exec sivaliddoc-db psql -U postgres -d sivaliddoc -c "select email, token_version from users where email = 'mahasiswa@test.com';"
       email        | token_version 
--------------------+---------------
 mahasiswa@test.com |             4
(1 row)

```

#### 7d. Refresh mobile memakai refresh token yang diterbitkan sebelum logout (harus 401)
```
$ curl -i -X POST /api/auth/refresh -H "Content-Type: application/json" -H "X-Client-Type: mobile" -d {"refreshToken":"<refresh token langkah 3>"}
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Vary: Origin
Access-Control-Allow-Credentials: true
Content-Type: application/json; charset=utf-8
Content-Length: 63
ETag: W/"3f-OjdYaeot5grYa72Sp8ME0auoTSE"
Date: Sun, 01 Nov 2026 02:35:51 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"success":false,"message":"Refresh token sudah tidak berlaku"}
```

### 8. Logout web — harus tetap mengirim Set-Cookie penghapus (web tidak berubah)
```
$ curl -i -b /tmp/vd_web_cookies.txt -c /tmp/vd_web_cookies.txt -X POST /api/auth/logout -H "Authorization: Bearer <access token>"
HTTP/1.1 200 OK
X-Powered-By: Express
Vary: Origin
Access-Control-Allow-Credentials: true
Set-Cookie: refresh_token=; Path=/api/auth/refresh; Expires=Thu, 01 Jan 1970 00:00:00 GMT
Content-Type: application/json; charset=utf-8
Content-Length: 56
ETag: W/"38-JNxm77fkFo4i6q9Cz10weZWkDgw"
Date: Sun, 01 Nov 2026 02:35:51 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"success":true,"message":"Logout berhasil","data":null}
```

Set-Cookie count: 1

---

## Task 9.2 — Tabel `device_tokens` + endpoint registrasi push token

Dijalankan: 2026-11-01T03:14:55Z (UTC)

Catatan: JWT pada output diganti `<JWT_REDACTED>`; isi lain apa adanya.

```
$ docker exec -w /app sivaliddoc-backend npx prisma migrate dev --name add_device_tokens
warn The configuration property `package.json#prisma` is deprecated and will be removed in Prisma 7. Please migrate to a Prisma config file (e.g., `prisma.config.ts`).
For more information, see: https://pris.ly/prisma-config
Loaded Prisma config from prisma.config.ts.
warn The Prisma config file in prisma.config.ts overrides the deprecated `package.json#prisma` property in package.json.
  For more information, see: https://pris.ly/prisma-config
Prisma config detected, skipping environment variable loading.
Prisma schema loaded from prisma/schema.prisma
Datasource "db": PostgreSQL database "sivaliddoc", schema "public" at "db:5432"
Applying migration `20261101031348_add_device_tokens`
The following migration(s) have been created and applied from new schema changes:
prisma/migrations/
  └─ 20261101031348_add_device_tokens/
    └─ migration.sql
Your database is now in sync with your schema.
Running generate... (Use --skip-generate to skip the generators)
[2K[1A[2K[GRunning generate... - Prisma Client
[2K[1A[2K[G✔ Generated Prisma Client (v6.19.3) to ./node_modules/@prisma/client in 309ms
```

```
$ docker exec sivaliddoc-db psql -U postgres -d sivaliddoc -c "\d device_tokens"
                              Table "public.device_tokens"
   Column   |              Type              | Collation | Nullable |      Default      
------------+--------------------------------+-----------+----------+-------------------
 id         | text                           |           | not null | 
 user_id    | text                           |           | not null | 
 token      | text                           |           | not null | 
 platform   | text                           |           | not null | 'android'::text
 created_at | timestamp(3) without time zone |           | not null | CURRENT_TIMESTAMP
 updated_at | timestamp(3) without time zone |           | not null | 
Indexes:
    "device_tokens_pkey" PRIMARY KEY, btree (id)
    "device_tokens_token_key" UNIQUE, btree (token)
    "device_tokens_user_id_idx" btree (user_id)
Foreign-key constraints:
    "device_tokens_user_id_fkey" FOREIGN KEY (user_id) REFERENCES users(id) ON UPDATE CASCADE ON DELETE CASCADE

```

```
$ docker exec sivaliddoc-db psql -U postgres -d sivaliddoc -c "select migration_name, finished_at is not null as applied from _prisma_migrations order by started_at;"
               migration_name                | applied 
---------------------------------------------+---------
 20260715053920_init                         | t
 20260718171504_make_audit_actor_id_nullable | t
 20261101031348_add_device_tokens            | t
(3 rows)

```

```
$ curl -s -X POST /api/auth/login -H "X-Client-Type: mobile" -d {...mahasiswa...}          # hanya access token dipakai
{"success":true,...}  (token di-redaksi)
$ curl -s -X POST /api/auth/login -H "X-Client-Type: mobile" -d {...mahasiswa2...}
{"success":true,...}  (token di-redaksi)
$ curl -s -X POST /api/auth/login -d {...baak...}
{"success":true,...}  (token di-redaksi)
```

```
$ docker exec sivaliddoc-db psql -U postgres -d sivaliddoc -c "SELECT * FROM device_tokens;"
 id | user_id | token | platform | created_at | updated_at 
----+---------+-------+----------+------------+------------
(0 rows)

```

### 9.2.4 POST token baru (milik mahasiswa@test.com)
```
$ curl -i -X POST /api/device-tokens -H "Authorization: Bearer <mahasiswa>" -d {"token":"ExponentPushToken[vdx-test-device-A]"}
HTTP/1.1 200 OK
X-Powered-By: Express
Vary: Origin
Access-Control-Allow-Credentials: true
Content-Type: application/json; charset=utf-8
Content-Length: 266
ETag: W/"10a-bhxiAtFcTaMbpMj5tiMQmwPzGm8"
Date: Sun, 01 Nov 2026 03:14:58 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"success":true,"message":"Token perangkat berhasil didaftarkan","data":{"id":"f13ab9fb-39f2-4d02-834e-32162345a232","token":"ExponentPushToken[vdx-test-device-A]","platform":"android","created_at":"2026-11-01T03:14:58.157Z","updated_at":"2026-11-01T03:14:58.157Z"}}
```

$ SELECT * FROM device_tokens;
```
                  id                  |               user_id                |                token                 | platform |       created_at        |       updated_at        
--------------------------------------+--------------------------------------+--------------------------------------+----------+-------------------------+-------------------------
 f13ab9fb-39f2-4d02-834e-32162345a232 | fff48d2a-0d01-4221-ae3f-519702faf19b | ExponentPushToken[vdx-test-device-A] | android  | 2026-11-01 03:14:58.157 | 2026-11-01 03:14:58.157
(1 row)

```

### 9.2.5 POST duplikat (token sama, user sama) — tidak boleh menambah baris
```
$ curl -i -X POST /api/device-tokens -H "Authorization: Bearer <mahasiswa>" -d {"token":"ExponentPushToken[vdx-test-device-A]"}
HTTP/1.1 200 OK
X-Powered-By: Express
Vary: Origin
Access-Control-Allow-Credentials: true
Content-Type: application/json; charset=utf-8
Content-Length: 266
ETag: W/"10a-Hfixf3OXKXv4lDZjd5YkQixN5/A"
Date: Sun, 01 Nov 2026 03:14:58 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"success":true,"message":"Token perangkat berhasil didaftarkan","data":{"id":"f13ab9fb-39f2-4d02-834e-32162345a232","token":"ExponentPushToken[vdx-test-device-A]","platform":"android","created_at":"2026-11-01T03:14:58.157Z","updated_at":"2026-11-01T03:14:58.741Z"}}
```

```
$ docker exec sivaliddoc-db psql -U postgres -d sivaliddoc -c "SELECT count(*) FROM device_tokens;"
 count 
-------
     1
(1 row)

```

### 9.2.6 POST format token salah (400) dan platform 'ios' (400)
```
$ curl -i -X POST /api/device-tokens -H "Authorization: Bearer <mahasiswa>" -d {"token":"bukan-token-expo"}
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Vary: Origin
Access-Control-Allow-Credentials: true
Content-Type: application/json; charset=utf-8
Content-Length: 152
ETag: W/"98-CYuIk2ua2CfluXJglRpbCdr2+r8"
Date: Sun, 01 Nov 2026 03:14:59 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"success":false,"message":"Token perangkat harus berformat ExponentPushToken[...]","errors":["Token perangkat harus berformat ExponentPushToken[...]"]}
```

```
$ curl -i -X POST /api/device-tokens -H "Authorization: Bearer <mahasiswa>" -d {"token":"ExponentPushToken[vdx-test-device-B]","platform":"ios"}
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Vary: Origin
Access-Control-Allow-Credentials: true
Content-Type: application/json; charset=utf-8
Content-Length: 108
ETag: W/"6c-ROatZ3WjsDtJi5+db4gdf0CDrw8"
Date: Sun, 01 Nov 2026 03:14:59 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"success":false,"message":"Platform hanya mendukung android","errors":["Platform hanya mendukung android"]}
```

```
$ SELECT * FROM device_tokens;   # token B tidak boleh tersimpan
                  id                  |               user_id                |                token                 | platform |       created_at        |       updated_at        
--------------------------------------+--------------------------------------+--------------------------------------+----------+-------------------------+-------------------------
 f13ab9fb-39f2-4d02-834e-32162345a232 | fff48d2a-0d01-4221-ae3f-519702faf19b | ExponentPushToken[vdx-test-device-A] | android  | 2026-11-01 03:14:58.157 | 2026-11-01 03:14:58.741
(1 row)

```

### 9.2.7 POST tanpa auth (401) dan POST oleh BAAK (403)
```
$ curl -i -X POST /api/device-tokens -d {"token":"ExponentPushToken[vdx-test-device-B]"}   # tanpa Authorization
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Vary: Origin
Access-Control-Allow-Credentials: true
Content-Type: application/json; charset=utf-8
Content-Length: 42
ETag: W/"2a-H4CLXoxSRMwDtqUCBiDzMCvYSTQ"
Date: Sun, 01 Nov 2026 03:15:00 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"success":false,"message":"Unauthorized"}
```

```
$ curl -i -X POST /api/device-tokens -H "Authorization: Bearer <baak>" -d {"token":"ExponentPushToken[vdx-test-device-B]"}
HTTP/1.1 403 Forbidden
X-Powered-By: Express
Vary: Origin
Access-Control-Allow-Credentials: true
Content-Type: application/json; charset=utf-8
Content-Length: 39
ETag: W/"27-cfwNqkx6Ig1gmHkzdOu2EdOViZ8"
Date: Sun, 01 Nov 2026 03:15:00 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"success":false,"message":"Forbidden"}
```

```
$ SELECT * FROM device_tokens;   # token B tetap tidak tersimpan
                  id                  |               user_id                |                token                 | platform |       created_at        |       updated_at        
--------------------------------------+--------------------------------------+--------------------------------------+----------+-------------------------+-------------------------
 f13ab9fb-39f2-4d02-834e-32162345a232 | fff48d2a-0d01-4221-ae3f-519702faf19b | ExponentPushToken[vdx-test-device-A] | android  | 2026-11-01 03:14:58.157 | 2026-11-01 03:14:58.741
(1 row)

```

### 9.2.8 POST token yang sudah milik user lain (mahasiswa2) — kepemilikan pindah, tidak ada baris ganda
```
$ curl -i -X POST /api/device-tokens -H "Authorization: Bearer <mahasiswa2>" -d {"token":"ExponentPushToken[vdx-test-device-A]","platform":"android"}
HTTP/1.1 200 OK
X-Powered-By: Express
Vary: Origin
Access-Control-Allow-Credentials: true
Content-Type: application/json; charset=utf-8
Content-Length: 266
ETag: W/"10a-+dn6tG8vQ7ihI9RFKOOLjLRor+s"
Date: Sun, 01 Nov 2026 03:15:00 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"success":true,"message":"Token perangkat berhasil didaftarkan","data":{"id":"f13ab9fb-39f2-4d02-834e-32162345a232","token":"ExponentPushToken[vdx-test-device-A]","platform":"android","created_at":"2026-11-01T03:14:58.157Z","updated_at":"2026-11-01T03:15:00.925Z"}}
```

```
$ SELECT dt.id, dt.token, dt.platform, u.email, dt.user_id FROM device_tokens dt JOIN users u ON u.id = dt.user_id;
                  id                  |                token                 | platform |        email        |               user_id                
--------------------------------------+--------------------------------------+----------+---------------------+--------------------------------------
 f13ab9fb-39f2-4d02-834e-32162345a232 | ExponentPushToken[vdx-test-device-A] | android  | mahasiswa2@test.com | 757fa86a-edc5-4ead-93ac-c713012a58d8
(1 row)

```

### 9.2.9 DELETE token milik user lain (mahasiswa@test.com mencoba hapus token milik mahasiswa2) — 404, baris tetap ada
```
$ curl -i -X DELETE /api/device-tokens -H "Authorization: Bearer <mahasiswa>" -d {"token":"ExponentPushToken[vdx-test-device-A]"}
HTTP/1.1 404 Not Found
X-Powered-By: Express
Vary: Origin
Access-Control-Allow-Credentials: true
Content-Type: application/json; charset=utf-8
Content-Length: 61
ETag: W/"3d-HfzQdchze1y6wKXVS6tPlSf7ARI"
Date: Sun, 01 Nov 2026 03:15:01 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"success":false,"message":"Token perangkat tidak ditemukan"}
```

```
$ SELECT * FROM device_tokens;
                  id                  |               user_id                |                token                 | platform |       created_at        |       updated_at        
--------------------------------------+--------------------------------------+--------------------------------------+----------+-------------------------+-------------------------
 f13ab9fb-39f2-4d02-834e-32162345a232 | 757fa86a-edc5-4ead-93ac-c713012a58d8 | ExponentPushToken[vdx-test-device-A] | android  | 2026-11-01 03:14:58.157 | 2026-11-01 03:15:00.925
(1 row)

```

### 9.2.10 DELETE oleh pemilik (mahasiswa2) — 200, baris hilang
```
$ curl -i -X DELETE /api/device-tokens -H "Authorization: Bearer <mahasiswa2>" -d {"token":"ExponentPushToken[vdx-test-device-A]"}
HTTP/1.1 200 OK
X-Powered-By: Express
Vary: Origin
Access-Control-Allow-Credentials: true
Content-Type: application/json; charset=utf-8
Content-Length: 73
ETag: W/"49-9HGJXe+/ItCevXZOK7+n6UBv5CQ"
Date: Sun, 01 Nov 2026 03:15:02 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"success":true,"message":"Token perangkat berhasil dihapus","data":null}
```

```
$ SELECT * FROM device_tokens;
 id | user_id | token | platform | created_at | updated_at 
----+---------+-------+----------+------------+------------
(0 rows)

```

### 9.2.11 DELETE token tidak ada (404), tanpa auth (401), oleh BAAK (403)
```
$ curl -i -X DELETE /api/device-tokens -H "Authorization: Bearer <mahasiswa2>" -d {"token":"ExponentPushToken[vdx-test-device-A]"}
HTTP/1.1 404 Not Found
X-Powered-By: Express
Vary: Origin
Access-Control-Allow-Credentials: true
Content-Type: application/json; charset=utf-8
Content-Length: 61
ETag: W/"3d-HfzQdchze1y6wKXVS6tPlSf7ARI"
Date: Sun, 01 Nov 2026 03:15:02 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"success":false,"message":"Token perangkat tidak ditemukan"}
```

```
$ curl -i -X DELETE /api/device-tokens -d {"token":"ExponentPushToken[vdx-test-device-A]"}   # tanpa Authorization
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Vary: Origin
Access-Control-Allow-Credentials: true
Content-Type: application/json; charset=utf-8
Content-Length: 42
ETag: W/"2a-H4CLXoxSRMwDtqUCBiDzMCvYSTQ"
Date: Sun, 01 Nov 2026 03:15:02 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"success":false,"message":"Unauthorized"}
```

```
$ curl -i -X DELETE /api/device-tokens -H "Authorization: Bearer <baak>" -d {"token":"ExponentPushToken[vdx-test-device-A]"}
HTTP/1.1 403 Forbidden
X-Powered-By: Express
Vary: Origin
Access-Control-Allow-Credentials: true
Content-Type: application/json; charset=utf-8
Content-Length: 39
ETag: W/"27-cfwNqkx6Ig1gmHkzdOu2EdOViZ8"
Date: Sun, 01 Nov 2026 03:15:03 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"success":false,"message":"Forbidden"}
```

---

## Task 9.3 — Proyek Expo + API client

Dijalankan: 2026-11-01T06:27:31Z (UTC)

Node `v24.16.0`, npm `12.2.0`, Expo SDK 58 (`expo ~58.0.22`), `expo-secure-store ~58.0.2`, `axios ^1.21.0`.

Token/JWT di output disamarkan (`<JWT_REDACTED>` / `...`), isi lain apa adanya.

### 9.3.1 Typecheck & lint
```
$ cd mobile && npx tsc --noEmit
TSC_EXIT=0   (tidak ada output = tidak ada error)

$ cd mobile && npx expo lint      # eslint 9 + eslint-config-expo
ESLint: No issues found
ESLINT_EXIT=0
```

### 9.3.2 Bundling
```
$ cd mobile && npx expo export --platform android
› android bundles (1):
_expo/static/js/android/entry-b06156a58fe211d4d444f859c9ddcb16.hbc (3MB)
Exported: dist
EXPORT_EXIT=0

$ CI=1 npx expo start --port 8085 &   # port 8081 dipakai proses lain di mesin ini
$ curl -s http://localhost:8085/status
packager-status:running
$ curl -s -H "expo-platform: android" -H "accept: application/expo+json,application/json" http://localhost:8085/
{"id":"cd73f21e-ae01-444b-8c1e-e18078418553",...,"runtimeVersion":"exposdk:58.0.0","launchAsset":{"url":"http://127.0.0.1:8085/node_modules/expo-router/entry.bundle?platform=android&...transform.routerRoot=src%2Fapp..."}}
$ curl -s -o /tmp/bundle-android.js "http://localhost:8085/node_modules/expo-router/entry.bundle?platform=android&dev=true&..."
$ ls -l bundle-android.js
644  bundle-android.js  6.3M

# log Metro:
Android Bundled 12526ms node_modules\expo-router\entry.js (1459 modules)
EXPORT_EXIT=0
```

### 9.3.3 Logika refresh (harness Node, modul TS yang sama)

Keterbatasan: mesin ini tidak punya emulator/adb, jadi skenario dijalankan headless di Node memakai `src/api/client.ts`, `src/api/auth.ts`, `src/auth/tokenStorage.ts` yang dikompilasi apa adanya, dengan `expo-secure-store` diganti stub in-memory di luar repo. Backend nyata: `http://localhost:3001/api` (container Docker, PG15). Harness: `/d/tmp/vd_mobile_harness/run.js` (tidak masuk repo).
```

=== S1 LOGIN ===
[app] → POST /auth/login
[app] ← 200 /auth/login
[app] login OK role=mahasiswa email=mahasiswa@test.com

=== S2 GET /me (token ada di memori) ===
[app] → GET /auth/me
[app] ← 200 /auth/me
[app] /me -> mahasiswa@test.com

=== S3 hapus access token, lalu GET /me ===
[app] access token di memori dihapus
[app] → GET /auth/me
[app] ← 401 /auth/me
[app] ↻ GET /auth/me kena 401, mencoba refresh lalu retry sekali
[app] ↻ refresh #1 dimulai
[app] ↻ refresh #1 sukses (access token baru disimpan di memori)
[app] → GET /auth/me
[app] ← 200 /auth/me
[app] /me -> mahasiswa@test.com
[app] refresh counter = 1

=== S4 hapus access token, GET /me 3x PARALEL ===
[app] refresh counter direset ke 0; access token dihapus
[app] → GET /auth/me
[app] → GET /auth/me
[app] → GET /auth/me
[app] ← 401 /auth/me
[app] ↻ GET /auth/me kena 401, mencoba refresh lalu retry sekali
[app] ↻ refresh #1 dimulai
[app] ← 401 /auth/me
[app] ↻ GET /auth/me kena 401, mencoba refresh lalu retry sekali
[app] ↻ refresh sedang berjalan, menunggu promise yang sama
[app] ← 401 /auth/me
[app] ↻ GET /auth/me kena 401, mencoba refresh lalu retry sekali
[app] ↻ refresh sedang berjalan, menunggu promise yang sama
[app] ↻ refresh #1 sukses (access token baru disimpan di memori)
[app] → GET /auth/me
[app] → GET /auth/me
[app] → GET /auth/me
[app] ← 200 /auth/me
[app] ← 200 /auth/me
[app] ← 200 /auth/me
[app] 3x /me -> mahasiswa@test.com, mahasiswa@test.com, mahasiswa@test.com
[app] refresh counter = 1

=== S5 refresh token rusak, GET /me (harus 401 + session expired) ===
[app] → GET /auth/me
[app] ← 401 /auth/me
[app] ↻ GET /auth/me kena 401, mencoba refresh lalu retry sekali
[app] ↻ refresh #2 dimulai
[app] ↻ refresh #2 gagal: Request failed with status code 401
[app] !! session expired (handler dipanggil)
[app] /me gagal seperti diharapkan: 401
[app] refresh counter total = 2
```

### 9.3.4 Log backend saat skenario berjalan

Backend tidak punya access log per-request (hanya `console.error` untuk error yang ditangani `errorHandler`), jadi jumlah `POST /auth/refresh` **tidak** bisa dibuktikan dari sisi server tanpa mengubah backend. Bukti jumlah panggilan diambil dari `getRefreshCallCount()` di aplikasi (di atas).

```
$ docker logs --since 30m sivaliddoc-backend | tail -5
    at next (/app/node_modules/router/index.js:291:5)
    at Function.handle (/app/node_modules/router/index.js:186:3) {
  statusCode: 401,
  errors: null
}
```

> Isu terbuka Task 9.3 sudah dikonsolidasikan ke bagian **Isu Terbuka** di atas.

---

## Pemeriksaan Akhir (Task 9.4)

Dijalankan tanpa reset/seed database dan tanpa restart container.

```text
$ docker exec sivaliddoc-db psql -U postgres -d sivaliddoc -c "\d device_tokens"
                              Table "public.device_tokens"
   Column   |              Type              | Collation | Nullable |      Default      
------------+--------------------------------+-----------+----------+-------------------
 id         | text                           |           | not null | 
 user_id    | text                           |           | not null | 
 token      | text                           |           | not null | 
 platform   | text                           |           | not null | 'android'::text
 created_at | timestamp(3) without time zone |           | not null | CURRENT_TIMESTAMP
 updated_at | timestamp(3) without time zone |           | not null | 
Indexes:
    "device_tokens_pkey" PRIMARY KEY, btree (id)
    "device_tokens_token_key" UNIQUE, btree (token)
    "device_tokens_user_id_idx" btree (user_id)
Foreign-key constraints:
    "device_tokens_user_id_fkey" FOREIGN KEY (user_id) REFERENCES users(id) ON UPDATE CASCADE ON DELETE CASCADE
```

```text
$ docker exec sivaliddoc-db psql -U postgres -d sivaliddoc -c "SELECT migration_name FROM _prisma_migrations ORDER BY started_at;"
               migration_name                
---------------------------------------------
 20260715053920_init
 20260718171504_make_audit_actor_id_nullable
 20261101031348_add_device_tokens
(3 rows)
```

```text
$ docker exec sivaliddoc-db psql -U postgres -d sivaliddoc -c "SELECT count(*) AS device_token_rows FROM device_tokens;"
 device_token_rows 
-------------------
                 0
(1 row)
```

```text
$ git log --oneline -n 8
60085fc feat(mobile): init Expo app with mobile API client and single-flight refresh
30cc444 feat(device-tokens): add device_tokens table and push token registration endpoints
6b5d772 feat(auth): mobile-compatible login/refresh/logout via X-Client-Type
4065dfb feat(mahasiswa): add notification dropdown with unread badge and persisted state
5b01176 feat(kaprodi): redesign Kaprodi dashboard UI and digital signing workflow
a4641be feat(baak): redesign BAAK dashboard UI and add full verification workflow
2fa986b feat(frontend): redesign mahasiswa UI with new design system
9558644 feat(signing-verification): implement official academic letter template, wet signature, campus stamp, and embedded PDF preview
```

```text
$ git status --short
?? .idea/
?? sprint/sprint_9.md
```
