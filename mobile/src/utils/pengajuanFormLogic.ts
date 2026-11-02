/**
 * Logika murni form pengajuan (Task 11.1, perbaikan 1 & 2).
 * Reducer + helper TANPA import React Native agar bisa diuji headless via Node.
 *
 * Semua keputusan state (perpindahan langkah, ganti jenis surat, siklus error
 * kirim) terpusat di sini; komponen layar hanya memanggil dispatch.
 */
import type { ApplicationType, FormValues } from '@/constants/applicationForm';
import { FORM_FIELDS, initialFormValues } from '@/constants/applicationForm';

function reducerWithBase(base: FormState) {
  return (state: FormState, action: FormAction): FormState => {
    if (action.type === 'RESET') {
      return { ...base, values: { ...base.values } };
    }
    return formReducer(state, action);
  };
}

/** Reducer lengkap siap dipakai useReducer (RESET memakai state awal profil). */
export function createFormReducer(nameFromProfile: string) {
  return reducerWithBase(initialFormState(nameFromProfile));
}
// ── Langkah ──────────────────────────────────────────────────────────────────

/** Langkah 1 = Isian (dengan pilihan jenis di atas), 2 = Lampiran, 3 = Tinjau. */
export const STEP_ISIAN = 1;
export const STEP_LAMPIRAN = 2;
export const STEP_TINJAU = 3;
export const LAST_STEP = 3;

// ── Error kirim: dua jenis (perbaikan 2) ─────────────────────────────────────

export const SUBMIT_ERROR_KINDS = ['before_send', 'uncertain'] as const;
export type SubmitErrorKind = (typeof SUBMIT_ERROR_KINDS)[number];

export type SubmitError = {
  kind: SubmitErrorKind;
  message: string;
};

export const OFFLINE_SUBMIT_MESSAGE =
  'Tidak ada koneksi internet. Pengajuan belum dikirim. Periksa koneksi Anda lalu coba lagi.';
export const UNCERTAIN_DELIVERY_MESSAGE =
  'Status pengiriman tidak pasti. Periksa daftar pengajuan sebelum mengirim ulang.';

/** Error "gagal sebelum terkirim": aman dicoba lagi, bisa hilang sendiri. */
export function makeBeforeSendError(message: string = OFFLINE_SUBMIT_MESSAGE): SubmitError {
  return { kind: 'before_send', message };
}

/** Error "status tidak pasti": JANGAN hilang sendiri, tanpa tombol coba lagi. */
export function makeUncertainError(message: string = UNCERTAIN_DELIVERY_MESSAGE): SubmitError {
  return { kind: 'uncertain', message };
}

/** Error before_send hilang otomatis saat koneksi kembali; uncertain tidak. */
export function shouldAutoDismissSubmitError(
  error: SubmitError | null,
  isConnected: boolean,
): boolean {
  if (!error) return false;
  return error.kind === 'before_send' && isConnected;
}

// ── Ganti jenis surat (perbaikan 1 poin 2) ───────────────────────────────────

/** Field yang sama di kedua jenis surat — dipertahankan saat ganti jenis. */
export const SHARED_FIELDS = ['nama_lengkap', 'nim', 'program_studi', 'tujuan'] as const;

/** Field opsional metadata — juga dipertahankan saat ganti jenis. */
const METADATA_FIELDS = ['instansi', 'contact', 'notes'] as const;

/**
 * Nilai setelah ganti jenis: field bersama + metadata dipertahankan, field
 * khusus jenis yang ditinggalkan dikosongkan.
 */
export function valuesAfterTypeChange(nextType: ApplicationType, values: FormValues): FormValues {
  const keep = new Set<string>([...SHARED_FIELDS, ...METADATA_FIELDS]);
  const next = initialFormValues();
  for (const key of Object.keys(next)) {
    if (keep.has(key)) {
      next[key] = values[key] ?? '';
    }
  }
  // Field khusus jenis tujuan (mis. semester/tahun_akademik untuk surat aktif,
  // tanggal_lulus/ipk/no_ijazah untuk SKL) tetap kosong — diisi ulang sendiri.
  void nextType;
  return next;
}

/** Field khusus jenis LAMA yang sudah terisi dan akan dibuang saat ganti jenis. */
export function typeSpecificFilledValues(
  currentType: ApplicationType,
  values: FormValues,
): string[] {
  const shared = new Set<string>([...SHARED_FIELDS, ...METADATA_FIELDS]);
  const names: string[] = [];
  for (const field of FORM_FIELDS[currentType]) {
    if (!shared.has(field.name) && (values[field.name] ?? '').trim().length > 0) {
      names.push(field.name);
    }
  }
  return names;
}

/**
 * Apakah ganti jenis perlu konfirmasi: hanya bila ada field khusus jenis lama
 * yang SUDAH TERISI (berbeda dari syarat konfirmasi back yang meliputi semua
 * isian + jenis terpilih).
 */
export function needsTypeChangeConfirmation(
  currentType: ApplicationType,
  values: FormValues,
): boolean {
  return typeSpecificFilledValues(currentType, values).length > 0;
}

// ── State + actions ──────────────────────────────────────────────────────────

export type FormState = {
  step: number;
  jenis: ApplicationType | null;
  values: FormValues;
  fieldErrors: Record<string, string>;
  /** Error kirim terakhir (belum tentu tampil — lihat selector). */
  submitError: SubmitError | null;
  submitted: boolean;
};

export type FormAction =
  | { type: 'SELECT_TYPE'; jenis: ApplicationType; confirmed?: boolean }
  | { type: 'SET_VALUE'; name: string; value: string }
  | { type: 'SET_FIELD_ERRORS'; errors: Record<string, string> }
  | { type: 'GO_TO_STEP'; step: number }
  | { type: 'BACK_STEP' }
  | { type: 'SUBMIT_ERROR'; error: SubmitError }
  | { type: 'DISMISS_SUBMIT_ERROR' }
  | { type: 'CONNECTIVITY_CHANGED'; isConnected: boolean }
  | { type: 'SUBMITTED'; id: string }
  | { type: 'RESET' };

export function initialFormState(nameFromProfile: string): FormState {
  return {
    step: STEP_ISIAN,
    jenis: null,
    values: { ...initialFormValues(), nama_lengkap: nameFromProfile },
    fieldErrors: {},
    submitError: null,
    submitted: false,
  };
}

/**
 * Keputusan SELECT_TYPE dari komponen: 'apply' (langsung), 'confirm'
 * (ada field khusus jenis lama yang terisi), 'noop' (jenis sama).
 */
export type SelectTypeDecision = 'apply' | 'confirm' | 'noop';

export function decideSelectType(state: Pick<FormState, 'jenis' | 'values'>, next: ApplicationType): SelectTypeDecision {
  if (state.jenis === next) {
    return 'noop';
  }
  if (state.jenis !== null && needsTypeChangeConfirmation(state.jenis, state.values)) {
    return 'confirm';
  }
  return 'apply';
}

/**
 * Reducer murni. Aturan siklus error (perbaikan 2):
 * - SUBMIT_ERROR mengganti submitError apa pun (kirim ulang = aksi sadar).
 * - GO_TO_STEP menghapus error before_send; uncertain tetap sampai DISMISS.
 * - CONNECTIVITY_CHANGED menghapus before_send saat online; uncertain tidak.
 */
export function formReducer(state: FormState, action: FormAction): FormState {
  switch (action.type) {
    case 'SELECT_TYPE': {
      if (state.jenis === action.jenis) {
        return state;
      }
      if (state.jenis !== null && needsTypeChangeConfirmation(state.jenis, state.values) && !action.confirmed) {
        return state; // komponen menanyakan konfirmasi dulu
      }
      return {
        ...state,
        jenis: action.jenis,
        values: valuesAfterTypeChange(action.jenis, state.values),
        fieldErrors: {},
      };
    }

    case 'SET_VALUE': {
      const values = { ...state.values, [action.name]: action.value };
      const fieldErrors = { ...state.fieldErrors };
      delete fieldErrors[action.name];
      // Mengubah isian membersihkan error before_send; uncertain tetap.
      if (state.submitError?.kind === 'before_send') {
        return { ...state, values, fieldErrors, submitError: null };
      }
      return { ...state, values, fieldErrors };
    }

    case 'SET_FIELD_ERRORS':
      return { ...state, fieldErrors: action.errors };

    case 'GO_TO_STEP':
      return {
        ...state,
        step: action.step,
        // Pindah langkah membersihkan before_send; uncertain tetap tersimpan.
        submitError: state.submitError?.kind === 'before_send' ? null : state.submitError,
      };

    case 'BACK_STEP': {
      if (state.step <= STEP_ISIAN) {
        return state;
      }
      return {
        ...state,
        step: state.step - 1,
        submitError: state.submitError?.kind === 'before_send' ? null : state.submitError,
      };
    }

    case 'SUBMIT_ERROR':
      return { ...state, submitError: action.error };

    case 'DISMISS_SUBMIT_ERROR':
      return { ...state, submitError: null };

    case 'CONNECTIVITY_CHANGED': {
      if (shouldAutoDismissSubmitError(state.submitError, action.isConnected)) {
        return { ...state, submitError: null };
      }
      return state;
    }

    case 'SUBMITTED':
      return { ...state, submitted: true };

    case 'RESET':
      // Reducer mentah tidak tahu nama profil; RESET ditangani createFormReducer.
      return state;

    default:
      return state;
  }
}

// ── Selector / helper keputusan UI ───────────────────────────────────────────

/** Apakah ada isian apa pun (untuk dialog "Buang isian?" di langkah 1). */
export function hasAnyInput(state: Pick<FormState, 'jenis' | 'values'>): boolean {
  if (state.jenis !== null) {
    return true;
  }
  return Object.values(state.values).some((value) => String(value).trim().length > 0);
}

/**
 * Keputusan tombol back Android:
 * - langkah > 1: mundur langkah.
 * - langkah 1 dengan jenis terpilih / ada isian: dialog "Buang isian?".
 * - langkah 1 kosong: keluar form.
 * Di layar sukses, back diteruskan ke sistem (layout arahkan ke landing).
 */
export type BackDecision =
  | { action: 'back_step' }
  | { action: 'confirm_discard' }
  | { action: 'exit' };

export function decideBack(state: Pick<FormState, 'step' | 'jenis' | 'values'>): BackDecision {
  if (state.step > STEP_ISIAN) {
    return { action: 'back_step' };
  }
  if (hasAnyInput(state)) {
    return { action: 'confirm_discard' };
  }
  return { action: 'exit' };
}

/** Reset penuh ("Buat pengajuan lain"): kembali ke state awal. */
export function makeResetAction(): FormAction {
  return { type: 'RESET' };
}
