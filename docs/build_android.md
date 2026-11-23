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
