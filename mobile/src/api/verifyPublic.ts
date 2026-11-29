/**
 * Verifikasi publik via QR (Task 12.2). Endpoint GET /api/verify/:documentId
 * TANPA auth → instance axios sendiri TANPA Authorization dan TANPA
 * interceptor refresh (client.ts utama tidak disentuh).
 * Klien TIDAK menghitung hash dan TIDAK memeriksa tanda tangan: hanya
 * menampilkan hasil dari backend.
 */
import { create, type AxiosError } from 'axios';

import { getApiBaseUrl, loadApiUrl } from '@/api/config';

/** Hasil khusus agar UI bisa membedakan 404/429/invalid/network (bukan semua "tidak valid"). */
export type VerifyOutcome =
  | { kind: 'result'; data: VerifyResponse }
  | { kind: 'not_found' }
  | { kind: 'rate_limited'; message: string }
  | { kind: 'network'; message: string };

export type VerifyFieldStatus = {
  fieldName: string;
  status: 'VALID' | 'TIDAK_VALID' | 'TIDAK_DITEMUKAN';
  value: string;
};

export type VerifyResponse = {
  verified: boolean;
  message: string;
  document_id: string;
  jenis_surat: string;
  fields: VerifyFieldStatus[];
  verification_details: {
    all_fields_match: boolean;
    root_hash_match: boolean;
    signature_valid: boolean;
    chain_valid: boolean;
    certificate_status: 'AKTIF' | 'EXPIRED';
  };
  certificate_info: {
    issued_to: string;
    issuer: string;
    valid_from: string;
    valid_until: string;
  };
};

/** Instance publik: tanpa Authorization, tanpa interceptor refresh, timeout 20 dtk. */
const publicClient = create({
  baseURL: getApiBaseUrl(),
  timeout: 20000,
  headers: { 'X-Client-Type': 'mobile' },
});

// Alamat server dinamis (Task 13.7): muat sekali lalu isi baseURL tiap request.
publicClient.interceptors.request.use(async (config) => {
  await loadApiUrl();
  config.baseURL = getApiBaseUrl();
  return config;
});

/**
 * GET /verify/:documentId.
 * 200 (verified true/false) dan 404 → hasil terstruktur; 429 dan error
 * jaringan/timeout → kategori terpisah dengan pesan Indonesia.
 */
export async function verifyDocument(documentId: string): Promise<VerifyOutcome> {
  try {
    const response = await publicClient.get(`/verify/${documentId}`, {
      // 200 dan 404 diperlakukan sebagai hasil (bukan exception).
      validateStatus: (status) => status === 200 || status === 404,
    });

    if (response.status === 404) {
      return { kind: 'not_found' };
    }

    const data = response.data?.data;
    if (!data || typeof data.verified !== 'boolean') {
      return { kind: 'network', message: 'Respons verifikasi tidak dikenali.' };
    }
    return { kind: 'result', data: data as VerifyResponse };
  } catch (err) {
    const axiosErr = err as AxiosError;
    if (axiosErr?.response?.status === 429) {
      const msg = (axiosErr.response.data as { message?: string } | undefined)?.message
        ?? 'Terlalu banyak permintaan verifikasi. Coba lagi dalam beberapa saat.';
      return { kind: 'rate_limited', message: msg };
    }
    const msg = axiosErr?.code === 'ECONNABORTED'
      ? 'Waktu tunggu habis.'
      : 'Tidak dapat menghubungi server verifikasi.';
    return { kind: 'network', message: msg };
  }
}
