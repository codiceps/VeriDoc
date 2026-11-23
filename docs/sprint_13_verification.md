# Sprint 13 — Verifikasi (Task 13.2: Build APK rilis / profil preview)

> Status: **APK build pertama SUDAH DIBANGUN DAN DIUJI — LULUS, dilakukan oleh
> pengguna** (satu HP fisik, hotspot HP + HTTP cleartext, tanpa kabel dan tanpa
> dev server). Ukuran APK 126 MB. LULUS semua: login, pengajuan dengan
> lampiran, push notifikasi, unduh + simpan/bagikan PDF, scan QR dari PDF,
> input manual UUID, QR asing. Catatan: APK ini memakai IP 10.119.36.198 yang
> tertanam; **build final nanti harus diuji ulang**. Masukan UI tercatat di
> Isu Terbuka (§13.2.7).
> Yang sudah dijalankan oleh agent (tercatat di commit Task 13.2):
> `npx expo config --type public` dua kali (tanpa variabel & dengan
> `EAS_BUILD_PROFILE=preview`), `npx expo-doctor`, `npx tsc --noEmit`,
> `npx expo lint`, `npx expo export --platform android` — ringkasan di bawah.
>
> Cabang kerja: `feature/chain-validation-port-migration`. Perintah dari `mobile/`.

## 13.2.1 Perubahan (dilakukan agent)

- `mobile/package.json` + lock: `npx expo install expo-build-properties`
  (58.0.12, + semver turunan) — SATU paket baru, tanpa --fix.
- `mobile/app.json`: hapus `android.permissions` statis (RECORD_AUDIO/CAMERA);
  CAMERA tetap dari plugin expo-camera; plugin expo-camera ditambah
  `recordAudioAndroid: false` (opsi resmi dari
  `node_modules/expo-camera/plugin/build/withCamera.js`: `recordAudioAndroid &&
  'android.permission.RECORD_AUDIO'`).
- `mobile/app.config.js` (baru): membungkus `app.json.expo`; hanya bila
  `process.env.EAS_BUILD_PROFILE === 'preview'` menambah plugin
  `expo-build-properties` dengan `android.usesCleartextTraffic: true`.
  Sumber EAS_BUILD_PROFILE: docs resmi EAS — "EAS Build Runtime Environment"
  (docs.expo.dev/build-reference/environment-variables), environment build
  cloud menyediakan EAS_BUILD_PROFILE. Di luar EAS variabel itu tidak ada.
- `mobile/eas.json`: profil `preview` baru (`distribution: "internal"`,
  `android.buildType: "apk"`, `env.EXPO_PUBLIC_API_URL =
  "http://10.119.36.198:3001/api"`). Profil `development` tidak berubah.

## 13.2.2 Bukti config (dilakukan agent, `npx expo config --type public`)

| Kondisi | build-properties | usesCleartextTraffic | RECORD_AUDIO | CAMERA | extra.eas.projectId |
|---|---|---|---|---|---|
| Tanpa variabel (lokal/dev) | tidak ditambahkan (statis) | tidak ada | 0 | ada | ada (883bf0ff-...) |
| EAS_BUILD_PROFILE=preview | ada + plugin | true | 0 | ada | ada (883bf0ff-...) |

POST_NOTIFICATIONS dan INTERNET ditambahkan otomatis oleh plugin/native
(expo-notifications manifest), bukan via app.json. Tidak ada folder android/
yang dibuat (tanpa prebuild permanen).

## 13.2.3 Langkah build — dijalankan pengguna (BELUM DIJALANKAN)

| # | Perintah | Hasil yang diharapkan |
|---|---|---|
| 1 | Pastikan backend jalan di laptop (`docker ps` → sivaliddoc-backend port 3001) | Container aktif; `curl http://localhost:3001/api/health` sukses dari laptop |
| 2 | HP tersambung ke hotspot laptop & HP dan laptop di jaringan sama; cek IP laptop (`ipconfig`) | IP = 10.119.36.198 (bila berubah → update eas.json lalu build ulang) |
| 3 | `eas build --profile preview --platform android` (dari mobile/) | Build cloud masuk antrean; selesai `Finished`; unduh APK dari link/QR |
| 4 | Pasang APK di HP | APK preview MENGGANTIKAN dev build (package & keystore sama: com.codiceps.veridoc); app "VeriDoc Mahasiswa" v1.0.0 |
| 5 | HP pakai hotspot laptop | Bila pakai Wi-Fi lain, backend tak terjangkau |

## 13.2.4 Daftar uji APK (dilakukan pengguna, catat hasilnya)

1. Login mahasiswa (HTTP cleartext ke backend hotspot).
2. Buat pengajuan + upload berkas syarat.
3. Push: ubah status via web (verify forward/tolak, sign approve/tolak) — banner heads-up (channel pengajuan_v3).
4. Unduh PDF dokumen SELESAI + buka.
5. Scan QR dari PDF di layar laptop → hasil per field.
6. Simpan/bagikan PDF lewat expo-sharing.
7. Logout → device_tokens baris hilang.
8. Rute /dev TIDAK tersedia (build rilis, `__DEV__` false).

## 13.2.5 Catatan keamanan

- Cleartext HTTP HANYA pada profil preview (`usesCleartextTraffic: true` via
  EAS_BUILD_PROFILE=preview), HANYA untuk demo sidang di jaringan hotspot;
  profil development (exp://, localhost) dan build rilis masa depan tidak
  cleartext. Jangan dibagikan ke pihak luar.
- IP laptop harus dicek ulang H-1 dan hari-H sidang; bila IP berubah,
  update `eas.json` → build ulang APK.
- Token push di log disamarkan (6 karakter awal); JWT di-redact oleh
  `redactTokensInText` di api/client.ts.

## 13.2.6 Checklist Task 13.2

| Butir | Status |
|---|---|
| expo-build-properties + app.config.js + eas.json preview + RECORD_AUDIO off | Selesai (commit agent) |
| Bukti config dua kondisi (config --type public) | Selesai (13.2.2) |
| `eas build --profile preview --platform android` | BELUM DIJALANKAN (pengguna) |
| Pasang APK + daftar uji 13.2.4 | BELUM DIJALANKAN (pengguna) |

## 13.2.7 Hasil uji APK build pertama (dilakukan oleh pengguna)

Skenario LULUS semua (satu HP fisik, hotspot HP + cleartext, tanpa kabel/dev
server): login; pengajuan dengan lampiran; push notifikasi; unduh dan
simpan/bagikan PDF; scan QR dari PDF; input manual UUID; QR asing.
Ukuran APK: **126 MB**. APK memakai IP 10.119.36.198 tertanam — build final
nanti harus diuji ulang.

### Isu Terbuka — masukan UI pengguna (untuk Task poles UI 13.0)

1. Tombol "Buat pengajuan" berada di bawah daftar — harus digulir dulu.
2. Beranda masih placeholder ("Konten beranda menyusul").
3. Unduh PDF tidak punya opsi simpan ke perangkat.
4. Input UUID manual dinilai repot.

## 13.0 Poles UI sebelum build final — BELUM DIBUILD / BELUM DIUJI DI HP

- **Tombol "Buat pengajuan"** pindah dari footer daftar ke baris header atas
  (judul + tombol prima "Buat" selalu terlihat tanpa scroll). Paginasi 12.0b,
  EmptyView, focus-error tidak tersentuh; tombol lama di footer dihapus
  (testID `buat-pengajuan-baru` kini hanya 1 di file — hasil grep).
- **Beranda** baru: sapaan nama + arahan singkat, tombol "Buat pengajuan baru",
  pintasan "Lihat semua pengajuan", tombol "Pindai QR Verifikasi". Placeholder
  "Konten beranda menyusul" dan petunjuk layar /dev dihapus dari tampilan.
  Warna hardcode yang identik dengan token tema diganti token
  (`#1d4ed8` → `colors.primary`, latar `colors.background`); login tidak disentuh.
- **"Simpan ke perangkat"** (detail, SELESAI): SAF `expo-file-system/legacy`
  (StorageAccessFramework — di SDK 58 masih diekspor penuh; bukti dari
  node_modules: `legacy/FileSystem.d.ts` baris 58 `writeAsStringAsync`,
  baris 303 `namespace StorageAccessFramework`, `EncodingType` di types:215;
  modul native `ExponentFileSystem` sudah ada di build 12.0 — tanpa paket/izin
  baru). Alur: tombol → pemilih folder sistem → tulis
  `<jenis-surat-slug>-<8awalID>.pdf` (byte → base64 per chunk 0x8000, tanpa
  spread array besar) → inline "PDF tersimpan di folder yang Anda pilih.".
  Batal pemilih → diam. Gagal tulis → berkas kosong dihapus + pesan
  "Gagal menyimpan: ... coba lagi". Tombol "Simpan / Bagikan PDF" tetap ada
  di atasnya. Petunjuk: "Android 11 ke atas tidak mengizinkan memilih folder
  Unduhan langsung; pilih atau buat subfolder, atau folder Dokumen."
  Cache privat tetap dibersihkan clearPdfCache seperti sebelumnya.
- **Scan QR:** input manual dilipat (toggle "+ Masukkan kode manual"; seluruh
  logika fix3 — kunci ref, keyboard, pesan invalid — tidak berubah). Tombol
  "Pilih gambar QR" (expo-document-picker type image/*, sudah di build native;
  TANPA izin kamera) → `Camera.scanFromURLAsync(uri, ['qr'])` (API terverifikasi
  dari node_modules; batasan Android: QR harus mengisi mayoritas gambar).
  Pesan: QR tak terbaca → "Kode QR tidak terbaca. Pastikan QR memenuhi sebagian
  besar gambar (potong gambar lebih dulu)."; QR bukan VeriDoc →
  "QR bukan dokumen VeriDoc."; batal picker → diam. Validasi
  extractDocumentId sama dengan kamera; kunci scannedRef/inFlightRef tetap;
  URL dari QR tetap tidak pernah dipanggil.
- **Skenario uji HP (dilakukan pengguna, setelah build ulang preview):**
  1. Daftar: tombol "Buat" di header terlihat tanpa scroll; paginasi tetap jalan; tidak ada tombol ganda.
  2. Beranda: 4 elemen baru; tidak ada teks placeholder/dev.
  3. Simpan ke perangkat: pilih folder → file muncul di folder pilihan; buka → PDF valid.
  4. Batal pemilih folder → tanpa pesan, tanpa berkas.
  5. Coba simpan lalu tolak izin/hapus folder → pesan gagal + Coba lagi.
  6. Pindai dari gambar potongan QR → hasil verifikasi muncul.
  7. Pindai dari tangkapan layar halaman penuh → pesan QR tidak terbaca.
  8. QR asing dari gambar → "QR bukan dokumen VeriDoc."
  9. Manual lipat: buka → kolom muncul; keyboard tidak menutupi; invalid → pesan.
- **Keterbatasan tercatat:** pindai dari gambar mensyaratkan QR mengisi
  sebagian besar gambar (batas ML Kit/scanFromURLAsync); saran pengembangan:
  unggah PDF ke verifikasi publik (endpoint backend belum ada).
- **Butir kecil (a)–(e) poin 5 rencana dicatat sebagai Isu Terbuka, tidak dikerjakan.**
- **Verifikasi agent:** `tsc --noEmit` exit 0; `expo lint` exit 0 (0 error,
  0 warning); `expo export --platform android` exit 0. TANPA modul native baru
  → cukup build preview biasa.
