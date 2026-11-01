/**
 * Panggilan API pengajuan (Task 11.1).
 * POST /applications — multipart/form-data:
 *   jenis_surat (teks), data_fields (string JSON), syarat (berkas, berulang).
 * Endpoint dan nama field SAMA dengan web (backend multer upload.array('syarat')).
 */
import { client } from '@/api/client';
import {
  FORM_FIELDS,
  OPTIONAL_METADATA_FIELDS,
  normalizeIpk,
  type ApplicationType,
  type FormValues,
  type PickedFile,
} from '@/constants/applicationForm';

/** Timeout lebih panjang untuk upload berkas (default instance 20 detik). */
export const UPLOAD_TIMEOUT_MS = 60000;

export type CreateApplicationPayload = {
  jenisSurat: ApplicationType;
  values: FormValues;
  files: PickedFile[];
};

export type CreatedApplication = {
  id: string;
  jenis_surat: string;
  status: string;
  created_at: string;
};

/**
 * Membangun FormData dari isian + berkas. Dibungkus factory agar interceptor
 * refresh+retry di client.ts bisa MEMBANGUN ULANG body (FormData di React
 * Native tidak menjamin bisa di-stream dua kali).
 */
export function buildCreateApplicationFormData(payload: CreateApplicationPayload): FormData {
  const form = new FormData();

  form.append('jenis_surat', payload.jenisSurat);

  // Hanya field yang dikenal skema jenis surat ini + metadata opsional (paritas web).
  const cleaned: Record<string, string> = {};
  for (const field of FORM_FIELDS[payload.jenisSurat]) {
    const raw = payload.values[field.name];
    if (raw !== undefined && raw !== null && String(raw).trim().length > 0) {
      cleaned[field.name] = normalizeIpk(raw).trim();
    }
  }
  for (const field of OPTIONAL_METADATA_FIELDS) {
    const raw = payload.values[field.name];
    if (raw !== undefined && raw !== null && String(raw).trim().length > 0) {
      // Metadata opsional TIDAK dinormalisasi IPK (bukan angka).
      cleaned[field.name] = String(raw).trim();
    }
  }

  form.append('data_fields', JSON.stringify(cleaned));

  for (const file of payload.files) {
    form.append('syarat', { uri: file.uri, name: file.name, type: file.mimeType } as unknown as Blob);
  }

  return form;
}

/**
 * POST /applications. Mengembalikan data pengajuan baru (id, status).
 * Content-Type TIDAK di-set eksplisit: React Native networking membuat
 * multipart/form-data + boundary sendiri (lihat docs/sprint_11_verification.md).
 */
export async function createApplication(payload: CreateApplicationPayload): Promise<CreatedApplication> {
  const response = await client.post('/applications', buildCreateApplicationFormData(payload), {
    timeout: UPLOAD_TIMEOUT_MS,
    headers: { 'Content-Type': undefined } as any,
    _formDataFactory: () => buildCreateApplicationFormData(payload),
  } as never);

  const data = response.data?.data;
  if (!data?.id) {
    throw new Error('Respons pengajuan tidak berisi id');
  }
  return {
    id: data.id,
    jenis_surat: data.jenis_surat,
    status: data.status,
    created_at: data.created_at,
  };
}
