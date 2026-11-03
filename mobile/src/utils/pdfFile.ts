/**
 * Logika murni PDF mahasiswa (Task 11.3). Tanpa import React Native / axios
 * agar bisa diuji headless via Node.
 */

// ── Nama berkas aman ─────────────────────────────────────────────────────────

/** Hanya huruf kecil, angka, dan garis bawah. */
export function sanitizeNamePart(raw: string): string {
  return (raw ?? '').toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 64);
}

/**
 * Nama berkas PDF di cache privat. Tidak memakai teks input pengguna:
 * jenis surat dan id keduanya dari sistem.
 */
export function pdfFileName(jenisSurat: string, documentId: string): string {
  return `surat-${sanitizeNamePart(jenisSurat)}-${sanitizeNamePart(documentId).slice(0, 8)}.pdf`;
}

// ── Validasi byte PDF ────────────────────────────────────────────────────────

/**
 * Berkas valid bila 1024 byte pertama (atau seluruh berkas bila lebih pendek)
 * diawali magic number "%PDF". Byte kosong → tidak valid.
 */
export function looksLikePdf(bytes: Uint8Array | null | undefined): boolean {
  if (!bytes || bytes.length < 4) {
    return false;
  }
  const head = bytes.subarray(0, Math.min(1024, bytes.length));
  const text = String.fromCharCode(...head);
  return text.startsWith('%PDF');
}

/** Byte awal dari respons arraybuffer (untuk dipakai sebelum menulis berkas). */
export function firstBytes(buffer: ArrayBuffer, count = 1024): Uint8Array {
  return new Uint8Array(buffer.slice(0, Math.min(count, buffer.byteLength)));
}

// ── Pemetaan error unduhan (DARI KODE STATUS SAJA, tanpa parse body) ──────────

export const PDF_ERROR_MESSAGES = {
  offline: 'Tidak ada koneksi internet.',
  unavailable: 'PDF tidak tersedia.',
  notReady: 'PDF belum tersedia.',
  server: 'Server sedang bermasalah. Coba lagi nanti.',
  unknown: 'Terjadi kesalahan. Silakan coba lagi.',
  invalidFile: 'Berkas PDF tidak valid.',
} as const;

export type PdfErrorCode = keyof typeof PDF_ERROR_MESSAGES | 'unauthorized' | null;

/**
 * Kode error dari status HTTP (null bila tidak ada respons = jaringan/timeout).
 * 401 → 'unauthorized' (session-expired sudah ditangani interceptor AuthContext).
 */
export function pdfErrorFromStatus(status: number | null | undefined): PdfErrorCode {
  if (status === null || status === undefined) {
    return 'offline';
  }
  if (status === 400) {
    return 'notReady';
  }
  if (status === 401) {
    return 'unauthorized';
  }
  if (status === 403 || status === 404) {
    return 'unavailable';
  }
  if (status >= 500) {
    return 'server';
  }
  return 'unknown';
}

/** Pesan Indonesia final dari kode. 'unauthorized' tidak dipakai sebagai pesan tombol. */
export function pdfErrorMessage(code: PdfErrorCode): string {
  if (code === null || code === 'unauthorized') {
    return PDF_ERROR_MESSAGES.unknown;
  }
  return PDF_ERROR_MESSAGES[code];
}

// ── Aturan tampil tombol berdasarkan status & pdf_path ───────────────────────

export type SaveButtonState = 'hidden' | 'active' | 'unavailable';

/**
 * 'hidden'      : status bukan SELESAI → tombol tidak dirender (teks penjelas).
 * 'active'      : SELESAI dan pdf_path ada → tombol aktif.
 * 'unavailable' : SELESAI tetapi pdf_path null/kosong → tombol nonaktif.
 */
export function saveButtonState(status: string, pdfPath: string | null | undefined): SaveButtonState {
  if (status !== 'SELESAI') {
    return 'hidden';
  }
  return pdfPath && pdfPath.trim().length > 0 ? 'active' : 'unavailable';
}
