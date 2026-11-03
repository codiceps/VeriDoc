/**
 * Unduh & bagikan PDF dokumen SELESAI (Task 11.3).
 * Opsi (a) disetujui: unduh lewat axios (arraybuffer) agar interceptor
 * 401 → refresh → retry di client.ts tetap berlaku; lalu byte ditulis ke
 * berkas di cache PRIVAT aplikasi (expo-file-system / File + Paths.cache).
 * Token tidak pernah masuk query string; pdf_path server tidak ditampilkan.
 */
import * as Sharing from 'expo-sharing';
import { Directory, File, Paths } from 'expo-file-system';

import { client } from '@/api/client';
import { pdfFileName, looksLikePdf, firstBytes, type PdfErrorCode } from '@/utils/pdfFile';

export const PDF_CACHE_DIR = 'veridoc-pdf';
const DOWNLOAD_TIMEOUT_MS = 60000;

/** Direktori cache privat untuk PDF: Paths.cache/veridoc-pdf/. */
function pdfDirectory(): Directory {
  return new Directory(Paths.cache, PDF_CACHE_DIR);
}

/**
 * Hapus seluruh PDF lama di folder cache. Dipanggil sebelum unduhan baru,
 * saat logout, dan saat session-expired (via AuthContext). Kegagalan
 * bersih-bersih TIDAK boleh menggagalkan alur pemanggil.
 */
export function clearPdfCache(): void {
  try {
    const dir = pdfDirectory();
    if (dir.exists) {
      dir.delete();
    }
  } catch {
    // diam: cache bisa dibersihkan lain kali
  }
}

/**
 * Unduh PDF lewat axios (interceptor refresh+retry tetap berlaku), validasi
 * magic "%PDF", tulis ke cache privat, lalu buka lembar bagikan sistem.
 * Mengembalikan null bila pengguna membatalkan lembar bagikan (bukan error).
 * Melempar PdfErrorCode bila unduhan/validasi gagal.
 */
export async function downloadAndSharePdf(jenisSurat: string, documentId: string): Promise<null> {
  // Bersihkan PDF lama sebelum unduhan baru (tidak menumpuk berkas).
  clearPdfCache();

  const dir = pdfDirectory();
  if (!dir.exists) {
    dir.create();
  }

  // GET arraybuffer; interceptor client.ts menangani 401 refresh+retry.
  const response = await client.get(`/applications/${documentId}/download`, {
    responseType: 'arraybuffer',
    timeout: DOWNLOAD_TIMEOUT_MS,
    // AbortController opsional; GET tanpa body aman diulang interceptor.
  });

  const buffer = response.data as ArrayBuffer;
  if (!buffer || buffer.byteLength === 0) {
    throw 'invalidFile' as PdfErrorCode;
  }
  if (!looksLikePdf(firstBytes(buffer))) {
    throw 'invalidFile' as PdfErrorCode;
  }

  const name = pdfFileName(jenisSurat, documentId);
  const file = new File(dir, name);
  if (file.exists) {
    file.delete();
  }
  file.create();
  file.write(new Uint8Array(buffer));

  if (!(await Sharing.isAvailableAsync())) {
    throw 'unknown' as PdfErrorCode;
  }

  const result = await Sharing.shareAsync(file.uri, {
    mimeType: 'application/pdf',
    dialogTitle: 'Bagikan PDF',
    UTI: 'com.adobe.pdf',
  });

  // Pengguna membatalkan lembar bagikan → bukan error.
  void result;
  return null;
}
