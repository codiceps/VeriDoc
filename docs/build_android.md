# Build APK Android VeriDoc Mahasiswa (demo sidang)

> Profil **preview** (Task 13.2) — APK rilis untuk demo: backend di laptop,
> HP terhubung lewat hotspot, HTTP cleartext **hanya untuk profil ini**.
> Status terakhir: lihat `docs/sprint_13_verification.md` (BELUM DIBUILD /
> BELUM DIUJI bila belum ada catatan hasil).

## Identitas build

| Item | Nilai |
|---|---|
| Package | `com.codiceps.veridoc` |
| App version | 1.0.0 (versionCode dikelola EAS — `appVersionSource: remote`) |
| Expo SDK | 58 |
| Profil EAS | `preview` (`distribution: internal`, `buildType: apk`) |
| Backend | `http://10.119.36.198:3001/api` (hanya di `eas.json build.preview.env`) |

## Prasyarat

1. Backend jalan di laptop: container Docker `sivaliddoc-backend` aktif
   (port 3001). Cek dari laptop: `curl http://localhost:3001/api/health`.
2. HP terhubung ke hotspot laptop (HP dan laptop di jaringan yang sama).
3. **IP laptop harus dicek ulang H-1 dan hari sidang** (`ipconfig` → alamat
   adapter hotspot). Bila IP berubah: update
   `mobile/eas.json → build.preview.env.EXPO_PUBLIC_API_URL` lalu **build
   ulang APK** (alamat ter-bake saat build, tidak bisa diubah di HP).

## Langkah build (dijalankan pemilik akun EAS)

```bash
cd mobile
eas build --profile preview --platform android
```

- Antrean cloud EAS; status akhir `Finished` + link unduhan APK + QR.
- APK preview **menggantikan** dev build di HP (package dan keystore sama —
  satu keystore per application identifier, dikelola EAS).
- Kredensial FCM V1 dan `google-services.json` yang sudah ada tetap berlaku
  (terikat ke `com.codiceps.veridoc`, bukan ke profil build).

## Cara pasang di HP

1. Unduh APK dari link EAS (atau scan QR dari HP).
2. Bila diminta, izinkan "Install aplikasi tidak dikenal" untuk browser.
3. Pasang; bila dev build lama ada, Android meminta menggantinya (tanda
   tangan sama) — setuju.
4. HP **wajib** terhubung hotspot laptop saat memakai app (backend lokal).

## Ukuran APK

126 MB (build pertama profil preview, dilaporkan pengguna)

## Daftar uji APK (lulus → catat di sprint_13_verification.md)

1. **Login** mahasiswa (HTTP cleartext via hotspot).
2. **Buat pengajuan** + upload berkas syarat.
3. **Push**: ubah status dari web BAAK/Kaprodi → banner heads-up muncul
   (channel `pengajuan_v3`); ketuk membuka detail yang benar.
4. **Unduh PDF** dokumen SELESAI dan buka.
5. **Scan QR**: pindai QR di PDF (tampil di layar laptop) → hasil verifikasi
   per field; uji juga input manual UUID/URL.
6. **Simpan/bagikan PDF** lewat expo-sharing.
7. **Logout** → baris `device_tokens` hilang; push tidak masuk lagi.
8. Rute `/dev` **tidak tersedia** (build rilis; `__DEV__` = false).

## Catatan keamanan cleartext

- HTTP cleartext diberlakukan HANYA pada profil preview (plugin
  `expo-build-properties` `usesCleartextTraffic: true` yang hanya aktif bila
  `EAS_BUILD_PROFILE=preview` — env resmi build cloud EAS).
- Hanya untuk demo sidang di jaringan hotspot pribadi; jangan dibagikan ke
  pihak luar dan jangan dipakai di jaringan publik.
- Profil development (`exp://`/dev client) dan build rilis masa depan tidak
  cleartext — backend publik harus HTTPS.

## Mengganti alamat server tanpa build ulang (Task 13.7)

Alamat backend tidak lagi hanya ter-bake dari `EXPO_PUBLIC_API_URL`. Pengguna
dapat menggantinya di aplikasi lewat tautan **"Pengaturan server"** di layar
Login dan di layar error **"Sesi tidak dapat dimuat"**. Nilai bawaan tetap
berasal dari build; bila belum pernah diubah, sumber tertulis **"Bawaan build"**.

- **Penyimpanan:** SecureStore key `veridoc_api_url`. Nilai ini dibaca sekali
  sebelum request pertama (resolver dinamis di `mobile/src/api/config.ts`).
  Karena SecureStore tidak dibersihkan saat APK diperbarui, **pengaturan manual
  bertahan saat APK diperbarui** (Android mempertahankan data SecureStore selama
  package/tanda tangan sama).
- **Normalisasi & validasi:** trim; tambah `http://` bila tanpa skema; hanya
  http/https; buang slash akhir; tambah `/api` bila path kosong. `https` boleh
  untuk host mana pun; `http` **hanya** untuk `localhost`/`127.0.0.1`/IP privat
  (`10.x`, `192.168.x`, `172.16-31.x`) — `http` ke host publik ditolak. Hasil
  normalisasi ditampilkan sebelum disimpan.
- **Tes koneksi:** `GET {base}/health`, timeout 8 detik, **tanpa** header
  `Authorization` dan tanpa mengirim token.
- **Keamanan sesi:** menekan **Simpan** atau **Kembalikan ke bawaan** akan
  **menghapus token tersimpan** (refresh token di SecureStore + access token di
  memori), lalu memuat ulang sesi → pengguna kembali ke layar login. Ini
  mencegah token dari server lama terkirim ke alamat baru.
- **Peringatan:** bila alamat bukan jaringan lokal/localhost (mis. `https` ke
  host publik), aplikasi menampilkan peringatan sebelum disimpan.

Langkah pemakaian di HP:

1. Buka aplikasi → tautan **"Pengaturan server"**.
2. Masukkan alamat, mis. `http://<IP-laptop>:3001/api` (atau `10.1.2.3:3001`).
3. Tekan **Tes koneksi** (harap "Terhubung").
4. **Simpan** → sesi berakhir → login ulang di server baru.
5. **Kembalikan ke bawaan** untuk kembali ke alamat build.

## Cadangan kabel USB: `adb reverse` (BELUM DIUJI)

Dipakai bila HP dan laptop tidak bisa satu hotspot. Kabel USB + `adb` (platform
tools Android) membuat HP dapat menjangkau backend laptop lewat `localhost`.

```bash
adb devices                 # pastikan HP terdeteksi
adb reverse tcp:3001 tcp:3001   # port 3001 HP -> port 3001 laptop
```

Lalu di **Pengaturan server** (aplikasi) atur alamat
`http://localhost:3001/api` → Tes koneksi → Simpan.

- Backend harus tetap jalan di laptop (container `sivaliddoc-backend`, port 3001).
- `adb reverse` perlu diulang setiap HP tercabut/hidup ulang.
- Cleartext ke `localhost` bergantung pada `usesCleartextTraffic` di build.
  Pada **build preview** plugin ini aktif, jadi jalur ini **diduga** berfungsi;
  pada build non-preview (tanpa cleartext) `http://localhost` **diduga diblokir**.
  Ini **dugaan dari konfigurasi**, bukan fakta hasil uji — **jalur ini BELUM DIUJI**.

## Catatan BAB V (siap tempel)

> Alamat server backend dapat diatur langsung dari aplikasi tanpa membangun
> ulang APK, melalui SecureStore (`veridoc_api_url`) dengan nilai bawaan dari
> build. Normalisasi membatasi `http` hanya untuk localhost/IP privat demi
> membatasi penyalahgunaan; `https` diizinkan untuk host mana pun. Setiap
> perubahan alamat menghapus token tersimpan sehingga token dari server lama
> tidak pernah dikirim ke server baru, dan pengguna harus login ulang. Trafik
> HTTP cleartext hanya diaktifkan pada profil build `preview` untuk keperluan
> demo; build rilis tidak cleartext sehingga server publik wajib HTTPS.
