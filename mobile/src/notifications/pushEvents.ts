/**
 * Pub-sub mini untuk event push (Task 12.1B). Notifikasi foreground memicu
 * refresh daftar/detail tanpa polling dan tanpa mengubah guard requestSeq
 * di tiap layar (event hanya memanggil fungsi load yang sudah ada).
 */
type Handler = () => void;

const handlers = new Set<Handler>();

/** Berlangganan event refresh pengajuan. Mengembalikan fungsi berhenti. */
export function subscribePengajuanRefresh(handler: Handler): () => void {
  handlers.add(handler);
  return () => {
    handlers.delete(handler);
  };
}

/** Terbitkan event refresh pengajuan. Handler error tidak boleh menjalar. */
export function emitPengajuanRefresh(): void {
  handlers.forEach((handler) => {
    try {
      handler();
    } catch {
      // abaikan: satu handler bermasalah tidak boleh mengganggu yang lain
    }
  });
}
