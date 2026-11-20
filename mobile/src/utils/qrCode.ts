/**
 * Ekstraksi documentId dari isi QR (Task 12.2, revisi 12.2-fix).
 * Terima:
 *  (a) UUID murni utuh, atau
 *  (b) teks TANPA spasi berawalan http:// atau https:// yang BERAKHIR
 *      dengan /verify/<uuid> (trailing slash & query diizinkan) — FRONTEND_URL
 *      historis bisa berisi gabungan origin sehingga QR lama berisi teks koma.
 * UUID di tengah teks lain → DITOLAK. Host tidak divalidasi; URL dari QR
 * tidak pernah dipanggil (API selalu via EXPO_PUBLIC_API_URL).
 */

/** UUID kanonik 8-4-4-4-12 (hex). */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** URL (tanpa spasi) yang BERAKHIR /verify/<uuid>; trailing slash & query boleh. */
const VERIFY_URL_RE = /^https?:\/\/[^\s/]+\S*\/verify\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/?([?#].*)?$/i;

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
