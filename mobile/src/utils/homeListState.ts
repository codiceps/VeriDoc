/**
 * Keadaan tampilan daftar permohonan di Beranda (Task 13.10).
 *
 * Membedakan "sedang memuat" dari "kosong" dan "gagal", supaya empty state
 * tidak muncul sebelum data pertama selesai dimuat atau saat muat gagal.
 * Fungsi murni: tidak menyentuh store, tidak mengubah aturan cache.
 *
 * Aturan:
 *  - `loading`: belum pernah berhasil memuat dan belum ada error.
 *  - `error`:   muat pertama gagal (belum pernah berhasil memuat).
 *  - `empty`:   sudah pernah memuat dan hasilnya 0 dokumen.
 *  - `list`:    sudah pernah memuat dan ada dokumen.
 *
 * Kegagalan muat ULANG setelah pernah berhasil tetap `list` (bukan `error`),
 * karena tampilan lama masih sah ditampilkan.
 */
export type HomeListState = 'loading' | 'error' | 'empty' | 'list';

export type HomeListInput = {
  hasLoaded: boolean;
  loading: boolean;
  error: string | null;
  count: number;
};

export function deriveHomeListState(input: HomeListInput): HomeListState {
  if (input.hasLoaded) {
    return input.count === 0 ? 'empty' : 'list';
  }
  if (input.error) return 'error';
  // `loading` sengaja tidak wajib true: keadaan "belum dimuat dan belum
  // memulai" juga harus tampil sebagai placeholder, bukan empty state.
  return 'loading';
}