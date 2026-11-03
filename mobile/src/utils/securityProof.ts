/**
 * Logika murni bukti keamanan dokumen (Task 11.4). Tanpa import React
 * Native agar bisa diuji headless via Node. Klien HANYA MENAMPILKAN nilai
 * persis dari backend — tidak menghitung ulang hash atau memeriksa ttd.
 */
import { FIELD_LABELS, type ApplicationType } from '@/constants/applicationForm';

export type FieldHash = { fieldName: string; hash: string };

export type SecurityProof = {
  root_hash: string;
  hash_algorithm: string;
  signature_algorithm: string;
  signed_by: string | null;
  signed_at: string;
};

// ── Pemotongan hash ──────────────────────────────────────────────────────────

/** "16 karakter awal…8 karakter akhir"; bila sudah pendek, tampil utuh. */
export function truncateHash(hash: string | null | undefined): string {
  if (!hash) return '-';
  const h = String(hash);
  if (h.length <= 26) return h;
  return `${h.slice(0, 16)}…${h.slice(-8)}`;
}

// ── Label field ──────────────────────────────────────────────────────────────

/** Nama field → label Indonesia; nama tak dikenal tampil apa adanya. */
export function fieldLabel(fieldName: string): string {
  return FIELD_LABELS[fieldName] ?? fieldName;
}

/**
 * Daftar hash per field diurutkan alfabetis berdasarkan fieldName
 * (urutan penyajian; nilai TIDAK diubah — backend yang menentukan isi).
 */
export function sortedFieldHashes(fields: FieldHash[] | null | undefined): FieldHash[] {
  if (!Array.isArray(fields)) return [];
  return [...fields].sort((a, b) => (a.fieldName < b.fieldName ? -1 : a.fieldName > b.fieldName ? 1 : 0));
}

// ── Visibilitas bagian bukti keamanan ────────────────────────────────────────

export type SecurityVisibility = 'hidden' | 'unavailable' | 'visible';

/**
 * 'hidden'      : status bukan SELESAI → bagian tidak dirender.
 * 'unavailable' : SELESAI tetapi data (security/field_hashes) null/kosong →
 *                 tampil "Data bukti keamanan tidak tersedia untuk dokumen ini."
 * 'visible'     : SELESAI dengan data lengkap.
 */
export function securityVisibility(
  status: string,
  security: SecurityProof | null | undefined,
  fieldHashes: FieldHash[] | null | undefined,
): SecurityVisibility {
  if (status !== 'SELESAI') return 'hidden';
  const hasSecurity =
    !!security &&
    typeof security.root_hash === 'string' &&
    security.root_hash.length > 0 &&
    typeof security.signed_at === 'string';
  const hasFields = Array.isArray(fieldHashes) && fieldHashes.length > 0;
  return hasSecurity && hasFields ? 'visible' : 'unavailable';
}

// ── Penyusunan ringkasan ─────────────────────────────────────────────────────

export type SecuritySummaryRow = { label: string; value: string };

/** Baris ringkasan: algoritma hash, algoritma ttd, penandatangan, waktu. */
export function summaryRows(proof: SecurityProof, formatDateTime: (iso: string) => string): SecuritySummaryRow[] {
  return [
    { label: 'Algoritma hash', value: proof.hash_algorithm },
    { label: 'Algoritma tanda tangan', value: proof.signature_algorithm },
    { label: 'Penandatangan', value: proof.signed_by ?? '-' },
    { label: 'Waktu tanda tangan', value: formatDateTime(proof.signed_at) },
  ];
}

/** Teks penjelas wajib di bagian bukti keamanan. */
export const SECURITY_EXPLANATION =
  'Setiap isian dokumen memiliki sidik jari (hash) sendiri. Perubahan sekecil apa pun pada satu isian akan terdeteksi saat verifikasi.';

/** Jenis surat → bagian label (untuk konteks, tidak dipakai menghitung hash). */
export function contextJenis(jenis: string): ApplicationType | string {
  return jenis;
}

// ── Ringkasan satu baris kartu (perbaikan visibilitas) ───────────────────

/**
 * Satu baris ringkasan kartu: "SHA-256 · Kaprodi Test · 18 Okt 2026".
 * Penandatangan kosong → "-"; tanggal tidak valid/null → "-".
 */
export function proofSummaryLine(
  proof: Pick<SecurityProof, 'hash_algorithm' | 'signed_by' | 'signed_at'> | null | undefined,
  formatDateTime: (iso: string | null | undefined) => string,
): string {
  if (!proof) return '-';
  const algo = proof.hash_algorithm?.trim() || '-';
  const signer = proof.signed_by?.trim() || '-';
  const time = proof.signed_at ? formatDateTime(proof.signed_at) : '-';
  return `${algo} · ${signer} · ${time}`;
}
