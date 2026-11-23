/**
 * Unduh & bagikan PDF dokumen SELESAI (Task 11.3).
 * Opsi (a) disetujui: unduh lewat axios (arraybuffer) agar interceptor
 * 401 → refresh → retry di client.ts tetap berlaku; lalu byte ditulis ke
 * berkas di cache PRIVAT aplikasi (expo-file-system / File + Paths.cache).
 * Token tidak pernah masuk query string; pdf_path server tidak ditampilkan.
 */
import * as Sharing from 'expo-sharing';
import { Directory, File, Paths } from 'expo-file-system';
// SAF (legacy API, masih didukung penuh di SDK 58): pemilih folder sistem,
// TANPA izin runtime baru (terbukti dari node_modules versi terpasang).
import { StorageAccessFramework, EncodingType, writeAsStringAsync } from 'expo-file-system/legacy';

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

/**
 * Simpan PDF ke folder pilihan pengguna lewat Storage Access Framework
 * (Task 13.0): pemilih folder sistem, tulis berkas baru, TANPA izin runtime
 * tambahan. Byte → base64 via chunk (tanpa spread array besar).
 * - Pengguna membatalkan pemilih folder → return { saved: false } (bukan error).
 * - Gagal tulis → melempar PdfErrorCode (pemanggil menampilkan Coba lagi).
 */
export async function savePdfToStorage(
  jenisSurat: string,
  documentId: string,
  bytes: Uint8Array,
): Promise<{ saved: boolean }> {
  const permissions = await StorageAccessFramework.requestDirectoryPermissionsAsync();
  if (!permissions.granted) {
    return { saved: false }; // batal: diam
  }

  const dirUri = permissions.directoryUri;
  const fileName = pdfFileName(jenisSurat, documentId);

  // createFileAsync membuat berkas KOSONG lalu mengembalikan uri-nya;
  // tulis isi sesudahnya. Gagal tulis → hapus berkas kosong agar tidak
  // tertinggal tanpa pemberitahuan, lalu lempar error.
  const fileUri = await StorageAccessFramework.createFileAsync(dirUri, fileName, 'application/pdf');
  try {
    // Byte → base64 per chunk 0x8000 (menghindari spread/apply pada array besar).
    let binary = '';
    const CHUNK = 0x8000;
    for (let i = 0; i < bytes.length; i += CHUNK) {
      binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
    }
    const base64 = globalThis.btoa(binary);
    await writeAsStringAsync(fileUri, base64, { encoding: EncodingType.Base64 });
    return { saved: true };
  } catch (err) {
    try {
      await StorageAccessFramework.deleteAsync(fileUri, { idempotent: true });
    } catch {
      // gagal hapus sisa: abaikan (pesan error tetap ditampilkan)
    }
    throw err;
  }
}
