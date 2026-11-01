# Sprint 10: Auth dan Navigasi

**Tujuan:** Mahasiswa bisa login/logout di aplikasi Android, berpindah antar tab, melihat profil, dan semua layar memiliki penanganan loading/error/offline yang seragam.

**Prasyarat:** Sprint 9 selesai (auth mobile di backend, proyek `mobile/` dengan API client dan tokenStorage).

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

## Task 10.1: Auth context + layar login/logout

- [ ] Selesai

**Prompt:**

```text
KONTEKS
mobile/ sudah punya API client (axios), tokenStorage (refresh token di SecureStore, access token di memori), dan fungsi login/refresh/logout. Aplikasi ini KHUSUS role Mahasiswa.

TUGAS
1. Buat AuthContext/provider dengan state: "loading" | "authenticated" | "unauthenticated", plus data user.
2. Bootstrap saat aplikasi dibuka: baca refresh token dari SecureStore; jika ada, panggil refresh lalu ambil data user (pakai endpoint "me" yang sudah ada, atau data user dari respons refresh jika itu yang tersedia); jika gagal, hapus token dan set "unauthenticated".
3. Layar login:
   - field identitas sesuai yang dipakai login web saat ini (cek form login web), dan password dengan tombol tampil/sembunyi,
   - validasi sisi klien (tidak kosong),
   - tombol dinonaktifkan dan ada indikator saat request berjalan (cegah double submit),
   - pesan error berbahasa Indonesia: kredensial salah (401), akun bukan Mahasiswa (403), jaringan/timeouts.
4. Logout: panggil endpoint logout, DELETE /api/device-tokens untuk token perangkat jika ada, hapus SecureStore, reset state.
5. Dengarkan event "session expired" dari API client dan lakukan logout bersih ke layar login.

BATASAN
- Jangan menyimpan password di mana pun.
- Jangan menampilkan pesan error mentah dari server/stack trace ke pengguna.
- Jangan menambah library state management; cukup Context + hooks.

KRITERIA SELESAI
- Login benar → masuk; login salah → pesan jelas; akun BAAK/Kaprodi → ditolak dengan pesan.
- Tutup paksa lalu buka aplikasi → tetap login (lewat refresh token).
- Logout → kembali ke login dan SecureStore bersih.
```

**Verifikasi:** rekaman layar atau log untuk setiap skenario di atas; output `SecureStore` tidak berisi token setelah logout (cek lewat log debug sementara, lalu hapus log-nya).

---

## Task 10.2: Navigasi tab + route guard

- [ ] Selesai

**Prompt:**

```text
TUGAS
1. Susun struktur Expo Router:
   - grup (auth) untuk login,
   - grup (tabs) untuk area terproteksi.
2. Tab: Beranda, Pengajuan, Notifikasi, Profil. Beri ikon (@expo/vector-icons) dan label Indonesia. Isi layar tab dengan placeholder sederhana (konten asli dikerjakan di sprint berikutnya).
3. Route guard di layout root: saat state "loading" tampilkan splash/indikator (jangan kedip ke layar login); "unauthenticated" → redirect ke login; "authenticated" → redirect ke tabs. Pengguna yang sudah login tidak boleh melihat layar login lewat tombol back.
4. Tab Notifikasi menampilkan badge jumlah notifikasi belum dibaca jika endpoint notifikasi yang ada menyediakannya; jika belum, biarkan tanpa badge dan catat di Isu Terbuka.

BATASAN
- Tidak ada logika bisnis di file layout selain guard.
- Pertahankan konsistensi gaya dengan konstanta tema (warna/spasi) di constants/.

KRITERIA SELESAI
- Tanpa login, semua rute terproteksi tidak bisa diakses (termasuk lewat deep link/back).
- Setelah login, empat tab bisa dibuka dan back dari tab pertama menutup aplikasi (bukan kembali ke login).
```

**Verifikasi:** uji manual: back setelah login, buka aplikasi dalam keadaan logout, buka dalam keadaan login. Catat hasilnya.

---

## Task 10.3: Layar profil mahasiswa

- [ ] Selesai

**Prompt:**

```text
TUGAS
1. Di tab Profil tampilkan data mahasiswa dari endpoint yang sudah ada: nama, NIM, program studi, email (field persisnya sesuai data user yang benar-benar tersedia; jangan mengarang field).
2. Tombol Keluar dengan dialog konfirmasi, memanggil logout dari Task 10.1.
3. Tampilkan versi aplikasi (dari app config) di bagian bawah.
4. Pull-to-refresh untuk memuat ulang data profil.

BATASAN
- Jangan menambahkan fitur edit profil.
- Jika ada field yang kosong, tampilkan "-" bukan "null"/"undefined".

KRITERIA SELESAI
- Data tampil benar sesuai akun yang login (bandingkan dengan DB/web).
- Logout dari layar ini membersihkan sesi seperti di Task 10.1.
```

---

## Task 10.4: Komponen state umum (loading, error, kosong, offline)

- [ ] Selesai

**Prompt:**

```text
TUGAS
1. Buat komponen reusable di mobile/src/components/:
   - LoadingView,
   - ErrorView (pesan + tombol "Coba lagi"),
   - EmptyView (ikon + pesan),
   - OfflineBanner (memakai @react-native-community/netinfo, install lewat `npx expo install`).
2. Buat utilitas mapApiError(error): menerjemahkan error axios ke pesan Indonesia (tanpa koneksi, timeout, 401/403/404/422, 5xx, tak dikenal). Dipakai semua layar.
3. Terapkan ke layar yang sudah ada (login, profil) dan siapkan pola yang sama untuk sprint berikutnya.
4. Konstanta tema terpusat di constants/ (warna, spasi, tipografi) agar tampilan seragam.

BATASAN
- Jangan menambah dependensi UI besar (mis. UI kit penuh); cukup komponen sederhana.

KRITERIA SELESAI
- Mematikan jaringan membuat OfflineBanner muncul dan error jaringan menampilkan ErrorView dengan pesan yang benar.
- Tidak ada pesan error berbahasa Inggris/mentah yang sampai ke pengguna.
```

---

## Definition of Done Sprint 10

- [ ] Login, bootstrap sesi, dan logout berfungsi untuk role Mahasiswa saja
- [ ] Empat tab + route guard berfungsi
- [ ] Profil menampilkan data asli
- [ ] Komponen state umum dipakai di semua layar
- [ ] Bukti uji manual tercatat di `docs/sprint_10_verification.md`
- [ ] Semua task ter-commit

## Catatan

- Layar tab selain Profil masih placeholder; konten asli di Sprint 11 dan 12.
- Jika endpoint "me" atau notifikasi belum ada, catat di Isu Terbuka dan jangan menambahnya tanpa persetujuan.
