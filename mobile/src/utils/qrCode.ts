/**
 * Ekstraksi documentId dari isi QR (Task 12.2).
 * Aturan anchor (disetujui): hanya terima
 *  (a) UUID murni utuh, atau
 *  (b) URL dengan path /verify/<uuid> (trailing slash & query diizinkan).
 * Teks lain yang kebetulan memuat UUID → DITOLAK.
 * Host TIDAK divalidasi (bisa berubah: IP LAN/domain/localhost); klien SELALU
 * memanggil API miliknya via EXPO_PUBLIC_API_URL, tidak pernah URL dari QR.
 */

/** UUID kanonik 8-4-4-4-12 (hex). */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** URL dengan path /verify/<uuid>; trailing slash dan query diizinkan. */
const VERIFY_URL_RE = /^https?:\/\/[^/]+\/verify\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/?(\?.*)?$/i;

/**
 * Ekstrak documentId dari isi QR / input manual.
 * Mengembalikan null bila bukan pola VeriDoc yang dikenali.
 */
export function extractDocumentId(raw: string): string | null {
  const text = (raw ?? '').trim();
  if (text.length === 0) return null;

  if (UUID_RE.test(text)) return text;

  const match = VERIFY_URL_RE.exec(text);
  return match ? match[1] : null;
}
