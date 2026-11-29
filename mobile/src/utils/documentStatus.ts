/**
 * Logika murni status & timeline dokumen (Task 11.2).
 * Tanpa import React Native agar bisa diuji headless via Node.
 *
 * Field yang DITERIMA dari backend (tidak semuanya dipakai):
 * - document: id, jenis_surat, status, data_fields (JSON, berisi uploaded_files
 *   dengan originalName/path/mimetype/size), field_hashes, rejection_reason,
 *   pdf_path (path server, JANGAN ditampilkan), created_at, updated_at.
 * - timeline: { action, details (JSON), timestamp } dari AuditLog.
 *   TIDAK dipakai/ditampilkan: aktor (actor_id), ip_address, path file server,
 *   isi details lain (previous_status/new_status/jenis_surat/root hash).
 * Yang DITAMPILKAN: aksi (tahap), waktu, dan alasan penolakan.
 */

// ── Peta status (SATU tempat; label final dari persetujuan rencana) ─────────

export type StatusTone = 'wait' | 'process' | 'done' | 'error' | 'unknown';

export type StatusMeta = {
  label: string;
  tone: StatusTone;
  bg: string;
  color: string;
  border: string;
};

export const DOCUMENT_STATUS_META: Record<string, StatusMeta> = {
  PENDING_VERIFIKASI: {
    label: 'Menunggu verifikasi',
    tone: 'wait',
    bg: '#fffbeb',
    color: '#d97706',
    border: '#fde68a',
  },
  PENDING_TTD: {
    label: 'Menunggu tanda tangan',
    tone: 'process',
    bg: '#eff6ff',
    color: '#2563eb',
    border: '#bfdbfe',
  },
  SELESAI: {
    label: 'Selesai',
    tone: 'done',
    bg: '#ecfdf5',
    color: '#059669',
    border: '#a7f3d0',
  },
  DITOLAK: {
    label: 'Ditolak',
    tone: 'error',
    bg: '#fef2f2',
    color: '#dc2626',
    border: '#fecaca',
  },
};

/** Status tidak dikenal ditampilkan apa adanya (tone abu-abu). */
export function statusMeta(status: string | null | undefined): StatusMeta {
  if (!status) {
    return { label: '-', tone: 'unknown', bg: '#f4f4f5', color: '#71717a', border: '#e4e4e7' };
  }
  return (
    DOCUMENT_STATUS_META[status] ?? {
      label: status,
      tone: 'unknown',
      bg: '#f4f4f5',
      color: '#71717a',
      border: '#e4e4e7',
    }
  );
}

// ── Format tanggal manual (tanpa Intl; zona waktu perangkat) ────────────────

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/** "14 Okt 2026" (zona waktu perangkat). */
export function formatDateIndo(iso: string | null | undefined): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** "14 Okt 2026, 09:05" (zona waktu perangkat). */
export function formatDateTimeIndo(iso: string | null | undefined): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/** "X jam lalu" / "X hari lalu" */
export function relativeTimeIndo(iso: string | null | undefined): string {
  if (!iso) return '-';
  const diff = Date.now() - new Date(iso).getTime();
  if (diff < 0) return 'Baru saja';
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Baru saja';
  if (mins < 60) return `${mins} menit lalu`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} jam lalu`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days} hari lalu`;
  const months = Math.floor(days / 30);
  return `${months} bulan lalu`;
}

// ── Timeline ─────────────────────────────────────────────────────────────────

export type TimelineStageState = 'done' | 'current' | 'pending' | 'error';

export type TimelineStage = {
  key: 'diajukan' | 'verifikasi' | 'ttd' | 'selesai';
  title: string;
  /** Keterangan singkat: waktu kejadian, atau status berjalan. */
  note: string | null;
  state: TimelineStageState;
};

export type DocumentLike = {
  status: string;
  created_at: string;
  updated_at?: string;
  rejection_reason?: string | null;
};

export type TimelineEntry = {
  action: string;
  timestamp: string;
  details?: { reason?: unknown } | null;
};

/** Aksi penolakan terakhir dari audit log; null bila tidak ada. */
function findRejection(log: TimelineEntry[]): { action: string; timestamp: string; reason: string | null } | null {
  for (let i = log.length - 1; i >= 0; i--) {
    const entry = log[i];
    if (entry.action === 'VERIFY_REJECT' || entry.action === 'SIGN_REJECT') {
      const raw = entry.details?.reason;
      return {
        action: entry.action,
        timestamp: entry.timestamp,
        reason: typeof raw === 'string' && raw.trim().length > 0 ? raw : null,
      };
    }
  }
  return null;
}

export type RejectionInfo = {
  /** Tahap tempat penolakan terjadi; null bila dokumen tidak ditolak. */
  stage: 'verifikasi' | 'ttd' | null;
  /** Sumber penentuan tahap; 'fallback' berarti log tidak berisi aksi reject. */
  source: 'VERIFY_REJECT' | 'SIGN_REJECT' | 'fallback' | null;
  time: string | null;
  reason: string | null;
};

/**
 * Informasi penolakan. Fallback (aksi reject tidak ada di log): tahap
 * verifikasi (status sebelumnya PENDING_VERIFIKASI) — dicatat di Isu Terbuka.
 */
export function rejectionInfo(doc: DocumentLike, log: TimelineEntry[]): RejectionInfo {
  if (doc.status !== 'DITOLAK') {
    return { stage: null, source: null, time: null, reason: null };
  }
  const rej = findRejection(log);
  if (rej) {
    return {
      stage: rej.action === 'SIGN_REJECT' ? 'ttd' : 'verifikasi',
      source: rej.action as RejectionInfo['source'],
      time: rej.timestamp,
      reason: rej.reason ?? doc.rejection_reason ?? null,
    };
  }
  return {
    stage: 'verifikasi',
    source: 'fallback',
    time: doc.updated_at ?? null,
    reason: doc.rejection_reason ?? null,
  };
}

/** Waktu dari entri log pertama dengan action tertentu. */
function logTime(log: TimelineEntry[], action: string): string | null {
  const entry = log.find((e) => e.action === action);
  return entry?.timestamp ?? null;
}

/**
 * Susun 4 tahap timeline dari dokumen + audit log:
 * Diajukan → Diverifikasi BAAK → Ditandatangani pejabat berwenang → Selesai.
 * - done: tahap tercapai (note = waktu nyata).
 * - current: tahap yang sedang berjalan (sesuai status dokumen).
 * - pending: belum tercapai (redup).
 * - error: tahap tempat penolakan terjadi (dari aksi log; fallback ke tahap
 *   sesuai status sebelumnya).
 * Tahap 4 (Selesai) memakai waktu SIGN_APPROVE yang sama; fallback updated_at.
 */
export function buildTimeline(doc: DocumentLike, log: TimelineEntry[]): TimelineStage[] {
  const rej = rejectionInfo(doc, log);
  const submitTime = logTime(log, 'SUBMIT') ?? doc.created_at;
  const verifyTime = logTime(log, 'VERIFY_FORWARD');
  const signTime = logTime(log, 'SIGN_APPROVE');

  const diajukan: TimelineStage = {
    key: 'diajukan',
    title: 'Diajukan',
    note: formatDateTimeIndo(submitTime),
    state: 'done',
  };

  let verifikasi: TimelineStage;
  if (rej.stage === 'verifikasi') {
    verifikasi = { key: 'verifikasi', title: 'Diverifikasi BAAK', note: formatDateTimeIndo(rej.time), state: 'error' };
  } else if (verifyTime) {
    verifikasi = { key: 'verifikasi', title: 'Diverifikasi BAAK', note: formatDateTimeIndo(verifyTime), state: 'done' };
  } else if (doc.status === 'PENDING_VERIFIKASI') {
    verifikasi = { key: 'verifikasi', title: 'Diverifikasi BAAK', note: 'Sedang diproses oleh BAAK', state: 'current' };
  } else if (doc.status === 'SELESAI' || doc.status === 'PENDING_TTD') {
    // Log tidak lengkap tapi status sudah melewati verifikasi: tandai done
    // dengan waktu updated_at.
    verifikasi = { key: 'verifikasi', title: 'Diverifikasi BAAK', note: formatDateTimeIndo(doc.updated_at ?? null), state: 'done' };
  } else {
    verifikasi = { key: 'verifikasi', title: 'Diverifikasi BAAK', note: null, state: 'pending' };
  }

  let ttd: TimelineStage;
  if (rej.stage === 'ttd') {
    ttd = { key: 'ttd', title: 'Ditandatangani pejabat berwenang', note: formatDateTimeIndo(rej.time), state: 'error' };
  } else if (rej.stage === 'verifikasi') {
    ttd = { key: 'ttd', title: 'Ditandatangani pejabat berwenang', note: null, state: 'pending' };
  } else if (signTime) {
    ttd = { key: 'ttd', title: 'Ditandatangani pejabat berwenang', note: formatDateTimeIndo(signTime), state: 'done' };
  } else if (doc.status === 'PENDING_TTD') {
    ttd = { key: 'ttd', title: 'Ditandatangani pejabat berwenang', note: 'Menunggu tanda tangan digital pejabat berwenang', state: 'current' };
  } else if (doc.status === 'SELESAI') {
    // Log tidak lengkap tapi dokumen sudah SELESAI: tandai done dengan waktu
    // updated_at (tanpa log tanda tangan yang bisa dipercaya).
    ttd = { key: 'ttd', title: 'Ditandatangani pejabat berwenang', note: formatDateTimeIndo(doc.updated_at ?? null), state: 'done' };
  } else {
    ttd = { key: 'ttd', title: 'Ditandatangani pejabat berwenang', note: null, state: 'pending' };
  }

  let selesai: TimelineStage;
  if (doc.status === 'SELESAI') {
    selesai = {
      key: 'selesai',
      title: 'Selesai',
      note: formatDateTimeIndo(signTime ?? doc.updated_at ?? null),
      state: 'done',
    };
  } else {
    selesai = { key: 'selesai', title: 'Selesai', note: null, state: 'pending' };
  }

  return [diajukan, verifikasi, ttd, selesai];
}

// ── Pengurutan daftar (Task 11.2 — fix urutan) ──────────────────────────────

export type SortableDocument = {
  id: string;
  created_at: string;
  [key: string]: unknown;
};

/** -1 bila a lebih baru, 1 bila b lebih baru, 0 tiebreak id. */
export function compareNewestFirst(a: SortableDocument, b: SortableDocument): number {
  const ta = Date.parse(a.created_at);
  const tb = Date.parse(b.created_at);
  const va = Number.isNaN(ta) ? Number.NEGATIVE_INFINITY : ta;
  const vb = Number.isNaN(tb) ? Number.NEGATIVE_INFINITY : tb;
  if (va !== vb) {
    return va > vb ? -1 : 1;
  }
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/**
 * Urutkan daftar dokumen TERBARU DI ATAS secara eksplisit (jangan bergantung
 * pada urutan server): created_at menurun; tanggal tidak valid paling bawah;
 * tiebreak stabil berdasarkan id; duplikat id dibuang (muat ganda).
 */
export function sortDocumentsNewestFirst<T extends SortableDocument>(docs: T[]): T[] {
  const byId = new Map<string, T>();
  for (const doc of docs) {
    if (!byId.has(doc.id)) {
      byId.set(doc.id, doc);
    }
  }
  return Array.from(byId.values()).sort(compareNewestFirst);
}
