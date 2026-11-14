/**
 * Panggilan API dokumen milik mahasiswa (Task 11.2). Hanya GET read-only.
 */
import { client } from '@/api/client';
import { sortDocumentsNewestFirst, type TimelineEntry } from '@/utils/documentStatus';
import type { FieldHash, SecurityProof } from '@/utils/securityProof';

export type UploadedFileMeta = {
  originalName: string;
  path: string;
  mimetype: string;
  size: number;
};

export type DocumentSummary = {
  id: string;
  jenis_surat: string;
  status: string;
  data_fields: Record<string, unknown>;
  rejection_reason: string | null;
  created_at: string;
  updated_at: string;
};

export type DocumentDetail = DocumentSummary & {
  pdf_path: string | null;
  /** Task 11.4: hanya ada (non-null) untuk pemilik dengan status SELESAI. */
  field_hashes: FieldHash[] | null;
  security: SecurityProof | null;
};

/** Metadata paginasi (Task 12.0b) — hanya ada bila server mengirimkannya. */
export type PaginationMeta = {
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
};

/**
 * GET /applications — daftar pengajuan milik pengguna.
 * Tanpa argumen: respons tanpa paginasi (jalur lama, identik perilaku e8519ca).
 * Dengan page/limit: server urut created_at desc; data.pagination berisi total,
 * page, limit, hasMore. Urutan akhir tetap dirapikan sortDocumentsNewestFirst.
 */
export const PAGE_SIZE = 20;

export async function listMyDocuments(
  page?: number,
  limit: number = PAGE_SIZE,
): Promise<{ documents: DocumentSummary[]; pagination?: PaginationMeta }> {
  const hasPage = typeof page === 'number';
  const response = await client.get('/applications', {
    params: hasPage ? { page, limit } : undefined,
  });
  const documents = response.data?.data?.documents;
  if (!Array.isArray(documents)) {
    throw new Error('Respons daftar pengajuan tidak berisi documents');
  }
  const pagination = response.data?.data?.pagination;
  return {
    documents: sortDocumentsNewestFirst(documents as DocumentSummary[]),
    pagination:
      pagination && typeof pagination.total === 'number' && typeof pagination.hasMore === 'boolean'
        ? (pagination as PaginationMeta)
        : undefined,
  };
}

/** GET /applications/:id — detail + timeline. 403/404 bila bukan miliknya. */
export async function getMyDocument(
  id: string,
): Promise<{ document: DocumentDetail; timeline: TimelineEntry[] }> {
  const response = await client.get(`/applications/${id}`);
  const document = response.data?.data?.document;
  const timeline = response.data?.data?.timeline;
  if (!document?.id) {
    throw new Error('Respons detail pengajuan tidak berisi document');
  }
  return {
    document: document as DocumentDetail,
    timeline: Array.isArray(timeline) ? (timeline as TimelineEntry[]) : [],
  };
}
