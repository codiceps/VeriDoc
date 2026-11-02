/**
 * Logika murni form pengajuan (Task 11.1 — revisi perbaikan 1 + perbaikan 2).
 * Reducer + helper TANPA import React Native agar bisa diuji headless via Node.
 *
 * Alur (revisi perbaikan 1):
 *   phase 'pick'  : layar Pilih Jenis Surat (tanpa indikator langkah).
 *   phase 'form'  : langkah 1 Isian → 2 Lampiran → 3 Tinjau & Kirim → sukses
 *                   (sukses = rute terpisah /pengajuan/sukses).
 *   Ganti jenis hanya lewat kembali ke fase pick dan MEMBUANG seluruh isian.
 *
 * Siklus error kirim (perbaikan 2, tidak berubah):
 *   before_send : aman dicoba lagi; hilang saat online / pindah langkah /
 *                 ubah isian.
 *   uncertain   : request sudah terkirim; tidak hilang sendiri, tanpa
 *                 "Coba lagi", hanya lewat Tutup.
 */
import type { ApplicationType, FormValues } from '@/constants/applicationForm';
import { initialFormValues } from '@/constants/applicationForm';

// ── Langkah ──────────────────────────────────────────────────────────────────

export const PHASE_PICK = 'pick';
export const PHASE_FORM = 'form';

/** Langkah 1 = Isian, 2 = Lampiran, 3 = Tinjau. */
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

// ── State + actions ──────────────────────────────────────────────────────────

export type FormState = {
  phase: typeof PHASE_PICK | typeof PHASE_FORM;
  step: number;
  jenis: ApplicationType | null;
  values: FormValues;
  fieldErrors: Record<string, string>;
  /** Error kirim terakhir (tampil per langkah — lihat selector selectVisibleError). */
  submitError: SubmitError | null;
};

export type FormAction =
  | { type: 'SELECT_TYPE'; jenis: ApplicationType }
  | { type: 'SET_VALUE'; name: string; value: string }
  | { type: 'SET_FIELD_ERRORS'; errors: Record<string, string> }
  | { type: 'GO_TO_STEP'; step: number }
  | { type: 'BACK_STEP' }
  | { type: 'DISCARD_ALL' }
  | { type: 'SUBMIT_ERROR'; error: SubmitError }
  | { type: 'DISMISS_SUBMIT_ERROR' }
  | { type: 'CONNECTIVITY_CHANGED'; isConnected: boolean };

export function initialFormState(nameFromProfile: string): FormState {
  return {
    phase: PHASE_PICK,
    step: STEP_ISIAN,
    jenis: null,
    values: { ...initialFormValues(), nama_lengkap: nameFromProfile },
    fieldErrors: {},
    submitError: null,
  };
}

/**
 * Reducer murni. Aturan:
 * - SELECT_TYPE hanya dari fase pick: langsung masuk form langkah 1 (isian
 *   masih kosong — pra-isi nama profil tetap).
 * - DISCARD_ALL: buang semua isian + jenis, kembali ke fase pick.
 * - GO_TO_STEP / BACK_STEP menghapus error before_send; uncertain tetap.
 * - SET_VALUE menghapus error before_send; uncertain tetap.
 * - CONNECTIVITY_CHANGED menghapus before_send saat online; uncertain tidak.
 */
export function formReducer(state: FormState, action: FormAction): FormState {
  switch (action.type) {
    case 'SELECT_TYPE': {
      if (state.phase === PHASE_FORM && state.jenis === action.jenis) {
        return state;
      }
      return {
        ...state,
        phase: PHASE_FORM,
        step: STEP_ISIAN,
        jenis: action.jenis,
        values: { ...initialFormValues(), nama_lengkap: state.values.nama_lengkap },
        fieldErrors: {},
      };
    }

    case 'SET_VALUE': {
      const values = { ...state.values, [action.name]: action.value };
      const fieldErrors = { ...state.fieldErrors };
      delete fieldErrors[action.name];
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

    case 'DISCARD_ALL':
      return {
        ...initialFormState(state.values.nama_lengkap ?? ''),
        submitError: null,
      };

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

    default:
      return state;
  }
}

/** Reducer lengkap siap dipakai useReducer (RESET memakai state awal profil). */
export function createFormReducer(nameFromProfile: string) {
  const base = initialFormState(nameFromProfile);
  return (state: FormState, action: FormAction): FormState => {
    if (action.type === 'DISCARD_ALL') {
      return { ...base, values: { ...base.values } };
    }
    return formReducer(state, action);
  };
}

// ── Selector / helper keputusan UI ───────────────────────────────────────────

/**
 * Apakah ada isian pengguna: nilai apa pun selain pra-isi nama profil, ATAU
 * ada lampiran (fileCount > 0). Pra-isi nama profil TIDAK dihitung.
 */
export function hasAnyInput(
  state: Pick<FormState, 'values'>,
  fileCount: number,
): boolean {
  if (fileCount > 0) {
    return true;
  }
  return Object.entries(state.values).some(
    ([key, value]) => key !== 'nama_lengkap' && String(value).trim().length > 0,
  );
}

/**
 * Keputusan back (tombol Android ATAU tautan "‹ Kembali" — perilaku sama):
 * - fase pick: keluar dari form ke landing.
 * - langkah 1 dengan isian/lampiran: dialog "Buang isian?" (Buang = DISCARD_ALL).
 * - langkah 1 tanpa isian: langsung kembali ke fase pick.
 * - langkah 2/3: mundur satu langkah tanpa dialog (isian dipertahankan).
 * - layar sukses: rute terpisah, back ditangani navigasi (menuju landing).
 */
export type BackDecision =
  | { action: 'exit' }
  | { action: 'confirm_discard' }
  | { action: 'back_to_pick' }
  | { action: 'back_step' };

export function decideBack(
  state: Pick<FormState, 'phase' | 'step' | 'values'>,
  fileCount: number,
): BackDecision {
  if (state.phase === PHASE_PICK) {
    return { action: 'exit' };
  }
  if (state.step > STEP_ISIAN) {
    return { action: 'back_step' };
  }
  if (hasAnyInput(state, fileCount)) {
    return { action: 'confirm_discard' };
  }
  return { action: 'back_to_pick' };
}

/**
 * Error kirim yang boleh tampil (turunan render, bukan state terpisah):
 * - uncertain: menempel di semua langkah sampai Tutup.
 * - before_send: hanya di langkah tempat ia terjadi (Tinjau).
 */
export function selectVisibleError(
  submitError: SubmitError | null,
  step: number,
): SubmitError | null {
  if (!submitError) {
    return null;
  }
  if (submitError.kind === 'uncertain') {
    return submitError;
  }
  return step === STEP_TINJAU ? submitError : null;
}
