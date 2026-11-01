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

