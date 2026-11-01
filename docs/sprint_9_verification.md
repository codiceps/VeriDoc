# Sprint 9 — Verifikasi Task 9.1 (Auth backend kompatibel mobile)

Dijalankan: 2026-11-01T02:35:44Z (UTC)

Backend: Docker container `sivaliddoc-backend` (nodemon, mount ./backend/src), DB `sivaliddoc-db`.
Base URL: http://localhost:3001/api

Catatan redaksi: nilai JWT pada output di bawah diganti `<JWT_REDACTED>` agar token tidak tercetak. Tidak ada perubahan lain pada output mentah.

---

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

## 2. Refresh web dengan cookie — perilaku lama harus identik (200 + Set-Cookie)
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

## 3. Login mobile — body berisi accessToken+refreshToken+user, TANPA Set-Cookie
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

## 4. Refresh mobile — token valid (dikirim di body, tanpa cookie)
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

## 5. Refresh mobile — token salah (harus 401)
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

## 5b. Refresh mobile — body tanpa refreshToken (harus 401, cookie diabaikan)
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

## 5c. Refresh mobile — token kedaluwarsa (harus 401)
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

## 6. Login mobile dengan akun BAAK dan Kaprodi (harus 403)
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

## 6b. Login web akun BAAK — harus tetap 200 + Set-Cookie (web tidak berubah)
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

## 7. Logout mobile menaikkan token_version, refresh token lama harus ditolak (401)

### 7a. token_version sebelum logout
```
$ docker exec sivaliddoc-db psql -U postgres -d sivaliddoc -c "select email, token_version from users where email = 'mahasiswa@test.com';"
       email        | token_version 
--------------------+---------------
 mahasiswa@test.com |             3
(1 row)

```

### 7b. Logout mobile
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

### 7c. token_version sesudah logout
```
$ docker exec sivaliddoc-db psql -U postgres -d sivaliddoc -c "select email, token_version from users where email = 'mahasiswa@test.com';"
       email        | token_version 
--------------------+---------------
 mahasiswa@test.com |             4
(1 row)

```

### 7d. Refresh mobile memakai refresh token yang diterbitkan sebelum logout (harus 401)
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

## 8. Logout web — harus tetap mengirim Set-Cookie penghapus (web tidak berubah)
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

# Task 9.2 — Tabel `device_tokens` + endpoint registrasi push token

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

## 9.2.4 POST token baru (milik mahasiswa@test.com)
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

## 9.2.5 POST duplikat (token sama, user sama) — tidak boleh menambah baris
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

## 9.2.6 POST format token salah (400) dan platform 'ios' (400)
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

## 9.2.7 POST tanpa auth (401) dan POST oleh BAAK (403)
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

## 9.2.8 POST token yang sudah milik user lain (mahasiswa2) — kepemilikan pindah, tidak ada baris ganda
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

## 9.2.9 DELETE token milik user lain (mahasiswa@test.com mencoba hapus token milik mahasiswa2) — 404, baris tetap ada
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

## 9.2.10 DELETE oleh pemilik (mahasiswa2) — 200, baris hilang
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

## 9.2.11 DELETE token tidak ada (404), tanpa auth (401), oleh BAAK (403)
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

# Task 9.3 — Proyek Expo + API client

Dijalankan: 2026-11-01T06:27:31Z (UTC)

Node `v24.16.0`, npm `12.2.0`, Expo SDK 58 (`expo ~58.0.22`), `expo-secure-store ~58.0.2`, `axios ^1.21.0`.

Token/JWT di output disamarkan (`<JWT_REDACTED>` / `...`), isi lain apa adanya.

## 9.3.1 Typecheck & lint
```
$ cd mobile && npx tsc --noEmit
TSC_EXIT=0   (tidak ada output = tidak ada error)

$ cd mobile && npx expo lint      # eslint 9 + eslint-config-expo
ESLint: No issues found
ESLINT_EXIT=0
```

## 9.3.2 Bundling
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

## 9.3.3 Logika refresh (harness Node, modul TS yang sama)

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

## 9.3.4 Log backend saat skenario berjalan

Backend tidak punya access log per-request (hanya `console.error` untuk error yang ditangani `errorHandler`), jadi jumlah `POST /auth/refresh` **tidak** bisa dibuktikan dari sisi server tanpa mengubah backend. Bukti jumlah panggilan diambil dari `getRefreshCallCount()` di aplikasi (di atas).

```
$ docker logs --since 30m sivaliddoc-backend | tail -5
    at next (/app/node_modules/router/index.js:291:5)
    at Function.handle (/app/node_modules/router/index.js:186:3) {
  statusCode: 401,
  errors: null
}
```

## Isu Terbuka (Task 9.3)

1. **Uji di HP fisik belum dijalankan oleh agent.** Mesin tidak punya emulator/adb, dan HP tidak dapat dikendalikan dari sini. Langkah uji manual ada di README + ringkasan di commit message; hasil di layar HP perlu direkam oleh pengguna.
2. **Tidak ada log akses di backend**, jadi jumlah refresh hanya terbukti dari penghitung di aplikasi (`getRefreshCallCount()`), bukan dari log server. Tidak mengubah backend sesuai batasan.
3. Port `8081` di mesin ini sudah dipakai proses lain (`expo start --lan` di folder lain), sehingga verifikasi Metro memakai port `8085`. Saat menjalankan sendiri, gunakan `npx expo start` (Metro akan memilih port bebas atau tanya).
4. `expo lint` sempat memasang `eslint` + `eslint-config-expo` + `eslint.config.js` (di luar axios/secure-store). Dipakai untuk `npx eslint .`; tidak ada error, satu warning axios sudah diperbaiki.
5. `npm audit` melaporkan 12–25 moderate vulnerabilities dari dependency template Expo; belum ditindak (bukan cakupan task).
