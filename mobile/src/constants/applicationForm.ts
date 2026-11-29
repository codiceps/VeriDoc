/**
 * Skema form pengajuan surat (Task 11.1).
 * Mencerminkan FIELD_SCHEMAS di backend/src/validators/applicationValidator.js
 * dan definisi field di frontend/src/pages/CreateApplication.jsx.
 *
 * File ini MURNI (tanpa import React Native) agar bisa diuji headless via Node.
 */

export type ApplicationType = 'surat_aktif_kuliah' | 'skl';

export type FieldType = 'text' | 'date' | 'numeric' | 'select';

export type FieldDef = {
  name: string;
  label: string;
  type: FieldType;
  required: boolean;
  placeholder?: string;
  /** Pilihan dropdown untuk field bertipe 'select' (paritas web). */
  options?: readonly string[];
  /** Teks bantuan di bawah kolom (mis. contoh format). */
  hint?: string;
  multiline?: boolean;
};

export const PROGRAM_STUDI_OPTIONS = ['TI', 'SI', 'RPL', 'MI', 'KA'] as const;
export const SEMESTER_OPTIONS = ['1', '2', '3', '4', '5', '6', '7', '8'] as const;

export const APPLICATION_TYPES: { value: ApplicationType; label: string; description: string }[] = [
  {
    value: 'surat_aktif_kuliah',
    label: 'Surat Aktif Kuliah',
    description: 'Menerangkan bahwa Anda masih aktif sebagai mahasiswa pada semester berjalan.',
  },
  {
    value: 'skl',
    label: 'Surat Keterangan Lulus',
    description: 'Menerangkan bahwa Anda telah lulus beserta IPK dan tanggal kelulusan.',
  },
];

export const SURAT_AKTIF_FIELDS: FieldDef[] = [
  {
    name: 'nama_lengkap',
    label: 'Nama Lengkap',
    type: 'text',
    required: true,
    placeholder: 'Contoh: Ahmad Dahlan',
  },
  {
    name: 'nim',
    label: 'NIM',
    type: 'text',
    required: true,
    placeholder: 'Contoh: 2110511001',
  },
  {
    name: 'program_studi',
    label: 'Program Studi',
    type: 'select',
    required: true,
    options: PROGRAM_STUDI_OPTIONS,
    placeholder: 'Pilih program studi',
  },
  {
    name: 'semester',
    label: 'Semester',
    type: 'select',
    required: true,
    options: SEMESTER_OPTIONS,
    placeholder: 'Pilih semester',
  },
  {
    name: 'tahun_akademik',
    label: 'Tahun Akademik',
    type: 'text',
    required: true,
    placeholder: 'Contoh: 2024/2025',
    hint: 'Format: YYYY/YYYY',
  },
  {
    name: 'tujuan',
    label: 'Keperluan / Tujuan Surat',
    type: 'text',
    required: true,
    placeholder: 'Contoh: Pengajuan Beasiswa Bank Indonesia 2025',
    multiline: true,
  },
];

export const SKL_FIELDS: FieldDef[] = [
  {
    name: 'nama_lengkap',
    label: 'Nama Lengkap',
    type: 'text',
    required: true,
    placeholder: 'Contoh: Ahmad Dahlan',
  },
  {
    name: 'nim',
    label: 'NIM',
    type: 'text',
    required: true,
    placeholder: 'Contoh: 2110511001',
  },
  {
    name: 'program_studi',
    label: 'Program Studi',
    type: 'select',
    required: true,
    options: PROGRAM_STUDI_OPTIONS,
    placeholder: 'Pilih program studi',
  },
  {
    name: 'tanggal_lulus',
    label: 'Tanggal Lulus',
    type: 'date',
    required: true,
    placeholder: 'dd/mm/yyyy',
  },
  {
    name: 'ipk',
    label: 'IPK Terakhir',
    type: 'numeric',
    required: true,
    placeholder: 'Contoh: 3.85',
    hint: 'Angka 0.00 - 4.00, pakai titik (koma otomatis diubah)',
  },
  {
    name: 'no_ijazah',
    label: 'No Ijazah (Opsional)',
    type: 'text',
    required: false,
    placeholder: 'Kosongkan jika belum terbit',
  },
  {
    name: 'tujuan',
    label: 'Keperluan / Tujuan Surat',
    type: 'text',
    required: false,
    placeholder: 'Contoh: Persyaratan Lamaran Pekerjaan',
    multiline: true,
  },
];

/**
 * Field metadata opsional yang juga ada di web (Ditujukan kepada, No. WhatsApp,
 * Catatan Tambahan). Backend tidak memvalidasinya (di luar FIELD_SCHEMAS) tetapi
 * ikut tersimpan di data_fields dan tampil di tinjauan web serta dashboard BAAK.
 */
export const OPTIONAL_METADATA_FIELDS: FieldDef[] = [
  {
    name: 'instansi',
    label: 'Ditujukan kepada / Instansi Penerima (Opsional)',
    type: 'text',
    required: false,
    placeholder: 'Contoh: Bank Indonesia / PT Maju Jaya',
    hint: 'Instansi penerima jika dicantumkan pada surat',
  },
  {
    name: 'contact',
    label: 'Nomor WhatsApp Aktif (Opsional)',
    type: 'text',
    required: false,
    placeholder: 'Contoh: 0812-3456-7890',
    hint: 'Dapat dihubungi jika berkas perlu konfirmasi',
  },
  {
    name: 'notes',
    label: 'Catatan Tambahan (Opsional)',
    type: 'text',
    required: false,
    placeholder: 'Tuliskan keterangan khusus jika instansi Anda meminta format atau lampiran spesifik.',
    multiline: true,
  },
];

export const FORM_FIELDS: Record<ApplicationType, FieldDef[]> = {
  surat_aktif_kuliah: SURAT_AKTIF_FIELDS,
  skl: SKL_FIELDS,
};

/** Label singkat untuk tinjauan & pesan error (tanpa suffix "(Opsional)"). */
export const FIELD_LABELS: Record<string, string> = {
  nama_lengkap: 'Nama Lengkap',
  nim: 'NIM',
  program_studi: 'Program Studi',
  semester: 'Semester',
  tahun_akademik: 'Tahun Akademik',
  tujuan: 'Keperluan / Tujuan Surat',
  tanggal_lulus: 'Tanggal Lulus',
  ipk: 'IPK Terakhir',
  no_ijazah: 'No Ijazah',
  instansi: 'Instansi Penerima',
  contact: 'No. WhatsApp',
  notes: 'Catatan Tambahan',
};

export const JENIS_SURAT_LABELS: Record<ApplicationType, string> = {
  surat_aktif_kuliah: 'Surat Aktif Kuliah',
  skl: 'Surat Keterangan Lulus',
};

/** Nilai awal seluruh isian (semua field semua jenis, seperti di web). */
export function initialFormValues(): Record<string, string> {
  return {
    nama_lengkap: '',
    nim: '',
    program_studi: '',
    semester: '',
    tahun_akademik: '',
    tujuan: '',
    tanggal_lulus: '',
    ipk: '',
    no_ijazah: '',
    instansi: '',
    contact: '',
    notes: '',
  };
}

// ── Batas lampiran (paritas backend multer + input web) ──────────────────────

export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB per berkas

export const ACCEPTED_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png'] as const;

export const ACCEPTED_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png'] as const;

// ── Validasi nilai field ─────────────────────────────────────────────────────

/**
 * Tanggal kalender sah dalam format YYYY-MM-DD.
 * Lebih ketat dari regex: 2026-13-45 ditolak, 2025-02-30 ditolak,
 * 2024-02-29 (kabisat) diterima.
 */
export function isValidCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));

  if (month < 1 || month > 12 || day < 1) {
    return false;
  }
  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year && probe.getUTCMonth() === month - 1 && probe.getUTCDate() === day
  );
}

/**
 * Normalisasi IPK: pengguna Indonesia sering mengetik koma desimal ("3,75").
 * Validator backend memperlakukan IPK sebagai string biasa tanpa pemeriksaan
 * angka, jadi normalisasi koma → titik dilakukan di klien agar PDF menampilkan
 * format yang benar.
 */
export function normalizeIpk(raw: string): string {
  return raw.trim().replace(',', '.');
}

/**
 * IPK setelah normalisasi harus angka 0.00 - 4.00 dengan maksimal 2 desimal.
 * Aturan klien ini LEBIH KETAT dari validator backend (yang hanya mewajibkan
 * string), tidak pernah lebih longgar.
 */
export function isValidIpk(normalized: string): boolean {
  if (!/^\d{1,2}(\.\d{1,2})?$/.test(normalized)) {
    return false;
  }
  const value = Number(normalized);
  return value >= 0 && value <= 4;
}

export type FormValues = Record<string, string>;

/** Validasi klien per langkah isian. Mengembalikan peta field → pesan error. */
export function validateFormValues(jenis: ApplicationType, values: FormValues): Record<string, string> {
  const errors: Record<string, string> = {};

  for (const field of FORM_FIELDS[jenis]) {
    const raw = values[field.name] ?? '';
    const filled = raw.trim().length > 0;

    if (field.required && !filled) {
      errors[field.name] = `${FIELD_LABELS[field.name] ?? field.name} wajib diisi.`;
      continue;
    }
    if (!filled) {
      continue;
    }

    if (field.type === 'date' && !isValidCalendarDate(raw.trim())) {
      errors[field.name] = `${FIELD_LABELS[field.name] ?? field.name} harus tanggal sah dengan format YYYY-MM-DD.`;
    }

    if (field.type === 'numeric') {
      const normalized = normalizeIpk(raw);
      if (!isValidIpk(normalized)) {
        errors[field.name] = 'IPK harus angka antara 0.00 sampai 4.00 (contoh: 3.85).';
      }
    }
  }

  return errors;
}

/**
 * Memetakan array `errors` dari respons 400 backend ke field terkait.
 * Format pesan backend: "Field <nama> wajib diisi untuk <jenis_surat>".
 * Pesan yang tidak cocok dengan field mana pun dikembalikan sebagai pesan umum.
 */
export function mapServerFieldErrors(serverErrors: unknown): {
  fieldErrors: Record<string, string>;
  generalMessage: string | null;
} {
  const fieldErrors: Record<string, string> = {};
  const generalMessages: string[] = [];

  if (!Array.isArray(serverErrors)) {
    return { fieldErrors, generalMessage: null };
  }

  for (const item of serverErrors) {
    if (typeof item !== 'string') {
      continue;
    }
    const match = /^Field (\w+) wajib diisi/.exec(item);
    if (match && FORM_FIELDS.surat_aktif_kuliah.some((f) => f.name === match[1])) {
      fieldErrors[match[1]] = item;
    } else {
      generalMessages.push(item);
    }
  }

  return { fieldErrors, generalMessage: generalMessages.length > 0 ? generalMessages.join(', ') : null };
}

// ── Validasi lampiran ────────────────────────────────────────────────────────

/** Tipe file terpilih sebelum dikirim (bentuk FormData RN). */
export type PickedFile = {
  uri: string;
  name: string;
  size?: number;
  mimeType: string;
};

function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot === -1 ? '' : name.slice(dot).toLowerCase();
}

/** Turunkan MIME type dari ekstensi nama file. */
export function mimeFromExtension(name: string): string | null {
  switch (extensionOf(name)) {
    case '.pdf':
      return 'application/pdf';
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg';
    case '.png':
      return 'image/png';
    default:
      return null;
  }
}

/**
 * Validasi satu file terpilih. Mengembalikan null bila sah, atau pesan error
 * Indonesia. MIME type dipastikan: bila mimeType dari DocumentPicker kosong
 * atau tidak dikenal, diturunkan dari ekstensi; yang tetap tidak cocok ditolak.
 */
export function validatePickedFile(asset: {
  name: string;
  size?: number;
  mimeType?: string;
}): { file: PickedFile } | { error: string } {
  const name = asset.name ?? 'berkas';

  if (typeof asset.size === 'number' && asset.size > MAX_FILE_SIZE_BYTES) {
    return { error: `Ukuran file "${name}" melebihi 5 MB.` };
  }

  let mimeType: string | null =
    typeof asset.mimeType === 'string' && ACCEPTED_MIME_TYPES.includes(asset.mimeType as never)
      ? asset.mimeType
      : null;

  if (!mimeType) {
    mimeType = mimeFromExtension(name);
  }

  if (!mimeType) {
    return { error: `Tipe file "${name}" tidak didukung. Hanya PDF, JPG, dan PNG yang diizinkan.` };
  }

  return { file: { uri: '', name, size: asset.size, mimeType } };
}
