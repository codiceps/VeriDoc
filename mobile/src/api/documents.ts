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

/** GET /applications — daftar pengajuan milik pengguna (urut terbaru). */
export async function listMyDocuments(): Promise<DocumentSummary[]> {
  const response = await client.get('/applications');
  const documents = response.data?.data?.documents;
  if (!Array.isArray(documents)) {
    throw new Error('Respons daftar pengajuan tidak berisi documents');
  }
  // Urutkan eksplisit terbaru di atas (jangan bergantung urutan server).
  return sortDocumentsNewestFirst(documents as DocumentSummary[]);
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
