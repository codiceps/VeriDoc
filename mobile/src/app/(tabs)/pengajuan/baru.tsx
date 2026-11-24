import * as DocumentPicker from 'expo-document-picker';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import NetInfo, { useNetInfo } from '@react-native-community/netinfo';

import { createApplication } from '@/api/applications';
import { useAuth } from '@/auth/AuthContext';
import {
  APPLICATION_TYPES,
  FIELD_LABELS,
  FORM_FIELDS,
  JENIS_SURAT_LABELS,
  OPTIONAL_METADATA_FIELDS,
  mapServerFieldErrors,
  normalizeIpk,
  validateFormValues,
  validatePickedFile,
  type ApplicationType,
  type FieldDef,
  type PickedFile,
} from '@/constants/applicationForm';
import {  radius, spacing, typography  } from '@/constants/theme';
import { useTheme } from '@/theme/ThemeProvider';
import {
  PHASE_PICK,
  STEP_ISIAN,
  STEP_LAMPIRAN,
  STEP_TINJAU,
  LAST_STEP,
  createFormReducer,
  decideBack,
  makeBeforeSendError,
  makeUncertainError,
  OFFLINE_SUBMIT_MESSAGE,
  UNCERTAIN_DELIVERY_MESSAGE,
  selectVisibleError,
  type BackDecision,
} from '@/utils/pengajuanFormLogic';
import { mapApiError } from '@/utils/apiError';

const STEP_LABELS: Record<number, string> = {
  [STEP_ISIAN]: 'Isian',
  [STEP_LAMPIRAN]: 'Lampiran',
  [STEP_TINJAU]: 'Tinjau & Kirim',
};

function formatSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '-';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function PengajuanBaruScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const router = useRouter();
  const { user } = useAuth();
  const netInfo = useNetInfo();

  const reducer = useMemo(() => createFormReducer(user?.name ?? ''), [user?.name]);
  const [state, dispatch] = useReducer(reducer, undefined, () =>
    reducer(undefined as never, { type: 'DISCARD_ALL' } as never),
  );
  const [files, setFiles] = useState<PickedFile[]>([]);
  const [fileNotice, setFileNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const mountedRef = useRef(true);
  const submitInFlightRef = useRef(false);
  const pickerBusyRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // (a) before_send hilang otomatis saat koneksi kembali; (b) uncertain tidak
  // (reduksi CONNECTIVITY_CHANGED hanya menghapus before_send).
  useEffect(() => {
    if (netInfo.isConnected === true) {
      dispatch({ type: 'CONNECTIVITY_CHANGED', isConnected: true });
    }
  }, [netInfo.isConnected]);

  // ── Back: tombol Android dan tautan "‹ Kembali" memakai keputusan sama ────
  const runBackDecision = useCallback(
    (decision: BackDecision) => {
      if (decision.action === 'exit') {
        router.replace('/pengajuan');
        return;
      }
      if (decision.action === 'confirm_discard') {
        Alert.alert('Buang isian?', 'Isian yang belum dikirim akan hilang.', [
          { text: 'Batal', style: 'cancel' },
          {
            text: 'Buang',
            style: 'destructive',
            onPress: () => {
              setFiles([]);
              setFileNotice(null);
              dispatch({ type: 'DISCARD_ALL' });
            },
          },
        ]);
        return;
      }
      if (decision.action === 'back_to_pick') {
        // Tanpa isian apa pun: langsung kembali ke Pilih Jenis.
        dispatch({ type: 'DISCARD_ALL' });
        return;
      }
      dispatch({ type: 'BACK_STEP' });
    },
    [router],
  );

  const goBack = useCallback(() => {
    runBackDecision(decideBack(state, files.length));
  }, [runBackDecision, state, files.length]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      goBack();
      return true;
    });
    return () => subscription.remove();
  }, [goBack]);

  // ── Lampiran ──────────────────────────────────────────────────────────────
  const pickDocuments = async () => {
    if (pickerBusyRef.current) return;
    pickerBusyRef.current = true;
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/jpeg', 'image/png'],
        multiple: true,
        copyToCacheDirectory: true,
      });
      if (result.canceled) return;

      const accepted: PickedFile[] = [];
      const rejected: string[] = [];

      for (const asset of result.assets) {
        const validated = validatePickedFile({ name: asset.name, size: asset.size, mimeType: asset.mimeType });
        if ('error' in validated) {
          rejected.push(validated.error);
          continue;
        }
        if (validated.file.size === undefined) {
          rejected.push(`Ukuran file "${asset.name}" tidak dapat dipastikan.`);
          continue;
        }
        accepted.push({ ...validated.file, uri: asset.uri });
      }

      if (accepted.length > 0) {
        setFiles((prev) => [...prev, ...accepted]);
      }
      setFileNotice(
        rejected.length > 0 ? rejected.join(' ') : accepted.length > 0 ? `${accepted.length} berkas ditambahkan.` : null,
      );
    } finally {
      pickerBusyRef.current = false;
    }
  };

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  // ── Kirim ─────────────────────────────────────────────────────────────────
  const handleSubmit = async () => {
    if (submitInFlightRef.current) return;

    const net = await NetInfo.fetch();
    if (!net.isConnected) {
      dispatch({ type: 'SUBMIT_ERROR', error: makeBeforeSendError(OFFLINE_SUBMIT_MESSAGE) });
      return;
    }

    submitInFlightRef.current = true;
    setSubmitting(true);

    try {
      const result = await createApplication({
        jenisSurat: state.jenis as ApplicationType,
        values: state.values,
        files,
      });
      const createdId = result.id;
      if (!mountedRef.current) return;
      // Sukses = rute terpisah: back dari sukses menuju landing, tidak kembali
      // ke form yang sudah terkirim.
      router.replace({
        pathname: '/pengajuan/sukses',
        params: { id: createdId, jenis: state.jenis ?? '' },
      });
    } catch (err) {
      if (!mountedRef.current) return;

      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 400) {
        const serverErrors = (err as { response?: { data?: { errors?: unknown } } })?.response?.data?.errors;
        const mapped = mapServerFieldErrors(serverErrors);
        if (Object.keys(mapped.fieldErrors).length > 0 || mapped.generalMessage) {
          dispatch({ type: 'GO_TO_STEP', step: STEP_ISIAN });
          dispatch({ type: 'SET_FIELD_ERRORS', errors: mapped.fieldErrors });
          dispatch({
            type: 'SUBMIT_ERROR',
            error: makeUncertainError(mapped.generalMessage ?? 'Periksa kembali isian yang ditandai.'),
          });
          return;
        }
      }

      if (status === 413) {
        dispatch({ type: 'GO_TO_STEP', step: STEP_LAMPIRAN });
        dispatch({ type: 'SUBMIT_ERROR', error: makeUncertainError('Ukuran file melebihi batas maksimum 5MB.') });
        return;
      }

      // Tanpa respons HTTP: timeout / koneksi putus SETELAH request terkirim.
      // JANGAN tawarkan kirim ulang otomatis (backend tidak punya idempotensi).
      if (!(err as { response?: unknown }).response) {
        const netNow = await NetInfo.fetch();
        dispatch({
          type: 'SUBMIT_ERROR',
          error: netNow.isConnected
            ? makeUncertainError(UNCERTAIN_DELIVERY_MESSAGE)
            : makeBeforeSendError(OFFLINE_SUBMIT_MESSAGE),
        });
        return;
      }

      dispatch({ type: 'SUBMIT_ERROR', error: makeUncertainError(mapApiError(err)) });
    } finally {
      submitInFlightRef.current = false;
      if (mountedRef.current) {
        setSubmitting(false);
      }
    }
  };

  const confirmSubmit = () => {
    Alert.alert(
      'Kirim pengajuan?',
      `Jenis surat: ${JENIS_SURAT_LABELS[state.jenis as ApplicationType]}.\nPastikan isian dan lampiran sudah benar.`,
      [
        { text: 'Batal', style: 'cancel' },
        { text: 'Kirim', onPress: () => void handleSubmit() },
      ],
    );
  };

  // ── Render bersama ────────────────────────────────────────────────────────
  const visibleError = selectVisibleError(state.submitError, state.step);

  const errorBlock = visibleError ? (
    <View style={styles.errorBlock}>
      <Text style={styles.errorText}>{visibleError.message}</Text>
      <View style={styles.errorActions}>
        {visibleError.kind === 'before_send' ? (
          <Pressable
            testID="coba-lagi"
            style={({ pressed }) => [styles.errorButton, styles.errorButtonPrimary, pressed && styles.pressed]}
            disabled={submitting}
            onPress={() => void handleSubmit()}>
            <Text style={[styles.errorButtonLabel, { color: colors.surface }]}>Coba lagi</Text>
          </Pressable>
        ) : null}
        <Pressable
          testID="tutup-error"
          style={({ pressed }) => [styles.errorButton, pressed && styles.pressed]}
          onPress={() => dispatch({ type: 'DISMISS_SUBMIT_ERROR' })}>
          <Text style={styles.errorButtonLabel}>Tutup</Text>
        </Pressable>
      </View>
    </View>
  ) : null;

  // ── Fase 0: Pilih Jenis Surat (tanpa indikator langkah) ───────────────────
  if (state.phase === PHASE_PICK) {
    return (
      <SafeAreaView style={styles.flex} edges={['top']}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.headerRow}>
            <Pressable hitSlop={12} onPress={() => router.replace('/pengajuan')}>
              <Text style={styles.backButton}>‹ Kembali</Text>
            </Pressable>
          </View>
          <Text style={styles.heading}>Pilih Jenis Surat</Text>
          <Text style={styles.sub}>Surat yang diajukan tidak dapat diganti setelah form diisi.</Text>
          {APPLICATION_TYPES.map((item) => (
            <Pressable
              key={item.value}
              testID={`jenis-${item.value}`}
              onPress={() => dispatch({ type: 'SELECT_TYPE', jenis: item.value })}
              style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
              <Text style={styles.cardTitle}>{item.label}</Text>
              <Text style={styles.cardDesc}>{item.description}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ── Fase form: langkah 1–3 ─────────────────────────────────────────────────
  const activeFields = state.jenis ? FORM_FIELDS[state.jenis] : [];

  return (
    <SafeAreaView style={styles.flex} edges={['top']}>
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'android' ? undefined : 'padding'}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.headerRow}>
          <Pressable hitSlop={12} onPress={goBack} disabled={submitting}>
            <Text style={styles.backButton}>‹ Kembali</Text>
          </Pressable>
          <Text style={styles.stepLabel}>
            Langkah {state.step} dari {LAST_STEP}
          </Text>
        </View>
        <Text style={styles.heading}>{STEP_LABELS[state.step]}</Text>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{JENIS_SURAT_LABELS[state.jenis as ApplicationType]}</Text>
        </View>

        {/* ── Langkah 1: isian ── */}
        {state.step === STEP_ISIAN && (
          <View>
            {activeFields.map((field) => (
              <FieldInput
                key={field.name}
                field={field}
                value={state.values[field.name] ?? ''}
                error={state.fieldErrors[field.name]}
                onChangeText={(text) => dispatch({ type: 'SET_VALUE', name: field.name, value: text })}
              />
            ))}
            <Text style={styles.sectionTitle}>Informasi Tambahan (Opsional)</Text>
            {OPTIONAL_METADATA_FIELDS.map((field) => (
              <FieldInput
                key={field.name}
                field={field}
                value={state.values[field.name] ?? ''}
                error={state.fieldErrors[field.name]}
                onChangeText={(text) => dispatch({ type: 'SET_VALUE', name: field.name, value: text })}
              />
            ))}
            <Text style={styles.hintText}>
              Nama diambil dari profil dan tetap dapat diubah, sama seperti di web.
            </Text>
          </View>
        )}

        {/* ── Langkah 2: lampiran ── */}
        {state.step === STEP_LAMPIRAN && (
          <View>
            <Text style={styles.sub}>
              Unggah dokumen pendukung seperti KRS, KHS, atau bukti pembayaran jika dipersyaratkan.
              Lampiran boleh kosong.
            </Text>
            <Pressable
              testID="pilih-berkas"
              onPress={() => void pickDocuments()}
              style={({ pressed }) => [styles.dropzone, pressed && styles.pressed]}>
              <Text style={styles.dropzoneTitle}>Pilih berkas</Text>
              <Text style={styles.dropzoneHint}>PDF, JPG, atau PNG — maksimal 5 MB per berkas</Text>
            </Pressable>
            {fileNotice ? <Text style={styles.noticeText}>{fileNotice}</Text> : null}
            {files.map((file, index) => (
              <View key={`${file.name}-${index}`} style={styles.fileRow}>
                <View style={styles.flex}>
                  <Text style={styles.fileName} numberOfLines={1}>
                    {file.name}
                  </Text>
                  <Text style={styles.fileMeta}>{formatSize(file.size)}</Text>
                </View>
                <Pressable hitSlop={10} onPress={() => removeFile(index)}>
                  <Text style={styles.fileRemove}>Hapus</Text>
                </Pressable>
              </View>
            ))}
          </View>
        )}

        {/* ── Langkah 3: tinjau & kirim ── */}
        {state.step === STEP_TINJAU && (
          <View>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{JENIS_SURAT_LABELS[state.jenis as ApplicationType]}</Text>
              {activeFields.map((field) => (
                <ReviewRow key={field.name} label={FIELD_LABELS[field.name] ?? field.name} value={state.values[field.name]} />
              ))}
              {state.values.instansi ? <ReviewRow label="Instansi Penerima" value={state.values.instansi} /> : null}
              {state.values.contact ? <ReviewRow label="No. WhatsApp" value={state.values.contact} /> : null}
              {state.values.notes ? <ReviewRow label="Catatan Tambahan" value={state.values.notes} /> : null}
            </View>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Lampiran ({files.length === 0 ? 'tidak ada' : files.length})</Text>
              {files.map((file, index) => (
                <Text key={`${file.name}-${index}`} style={styles.fileMeta} numberOfLines={1}>
                  • {file.name} · {formatSize(file.size)}
                </Text>
              ))}
            </View>
          </View>
        )}

        {/* Error kirim: (a) before_send di langkah tinjau; (b) uncertain menempel */}
        {errorBlock}
      </ScrollView>

      <View style={styles.footer}>
        <View style={styles.footerButtons}>
          {/* Langkah 1: tautan "‹ Kembali" di atas sudah ada → hanya Lanjut. */}
          {state.step > STEP_ISIAN && (
            <Pressable
              onPress={goBack}
              disabled={submitting}
              style={({ pressed }) => [styles.buttonSecondary, styles.footerBack, pressed && styles.pressed]}>
              <Text style={styles.buttonSecondaryLabel}>Kembali</Text>
            </Pressable>
          )}
          <Pressable
            testID="lanjut"
            onPress={() => {
              if (state.step === STEP_ISIAN) {
                if (!state.jenis) return;
                const errors = validateFormValues(state.jenis, state.values);
                dispatch({ type: 'SET_FIELD_ERRORS', errors });
                if (Object.keys(errors).length > 0) return;
                dispatch({ type: 'GO_TO_STEP', step: STEP_LAMPIRAN });
                return;
              }
              if (state.step === STEP_LAMPIRAN) {
                dispatch({ type: 'GO_TO_STEP', step: STEP_TINJAU });
                return;
              }
              confirmSubmit();
            }}
            disabled={submitting}
            style={({ pressed }) => [
              styles.buttonPrimary,
              state.step === STEP_ISIAN ? styles.flex : styles.flex,
              pressed && styles.pressed,
              submitting && styles.disabled,
            ]}>
            {submitting ? (
              <ActivityIndicator color={colors.surface} />
            ) : (
              <Text style={styles.buttonPrimaryLabel}>
                {state.step === STEP_TINJAU ? 'Kirim Pengajuan' : 'Lanjut'}
              </Text>
            )}
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function FieldInput({
  field,
  value,
  error,
  onChangeText,
}: {
  field: FieldDef;
  value: string;
  error?: string;
  onChangeText: (text: string) => void;
}) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>
        {field.label}
        {field.required ? ' *' : ''}
      </Text>
      <TextInput
        testID={`input-${field.name}`}
        style={[styles.input, field.multiline && styles.inputMultiline, error ? styles.inputError : null]}
        value={value}
        onChangeText={onChangeText}
        placeholder={field.placeholder}
        placeholderTextColor={colors.text.muted}
        multiline={field.multiline}
        numberOfLines={field.multiline ? 3 : 1}
        keyboardType={field.type === 'numeric' ? 'decimal-pad' : 'default'}
        autoCapitalize="none"
      />
      {field.type === 'numeric' && value.includes(',') ? (
        <Text style={styles.hintText}>Koma akan dikirim sebagai titik: {normalizeIpk(value)}</Text>
      ) : null}
      {field.hint ? <Text style={styles.hintText}>{field.hint}</Text> : null}
      {error ? <Text style={styles.fieldError}>{error}</Text> : null}
    </View>
  );
}

function ReviewRow({ label, value }: { label: string; value?: string }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  return (
    <View style={styles.reviewRow}>
      <Text style={styles.reviewLabel}>{label}</Text>
      <Text style={styles.reviewValue}>{value && value.trim().length > 0 ? value : '—'}</Text>
    </View>
  );
}

const makeStyles = (colors: typeof import('@/constants/theme').colors) =>
  StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: spacing.xxl, paddingBottom: spacing.xl6, backgroundColor: colors.background, flexGrow: 1 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backButton: { color: colors.primary, fontSize: 14, fontWeight: '600' },
  stepLabel: { ...typography.hint, color: colors.text.muted },
  heading: { ...typography.title, color: colors.text.primary, marginTop: spacing.sm },
  sub: { fontSize: 13, color: colors.text.secondary, marginTop: spacing.sm },
  badge: {
    marginTop: spacing.md,
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  badgeText: { fontSize: 11, fontWeight: '700', color: colors.text.secondary },
  sectionTitle: { ...typography.sectionTitle, color: colors.text.primary, marginTop: spacing.xxl, marginBottom: spacing.xs },
  card: {
    marginTop: spacing.md,
    padding: spacing.xl,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: colors.text.primary },
  cardDesc: { fontSize: 13, color: colors.text.secondary, marginTop: spacing.xs },
  field: { marginTop: spacing.xl },
  label: { fontSize: 12, fontWeight: '600', color: colors.text.secondary, marginBottom: spacing.xs },
  input: {
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: Platform.OS === 'android' ? 8 : 12,
    fontSize: 14,
    color: colors.text.primary,
    backgroundColor: colors.surface,
  },
  inputMultiline: { minHeight: 80, textAlignVertical: 'top' },
  inputError: { borderColor: colors.danger },
  hintText: { ...typography.hint, color: colors.text.muted, marginTop: spacing.xs },
  fieldError: { fontSize: 12, color: colors.danger, marginTop: spacing.xs },
  errorBlock: {
    marginTop: spacing.xl,
    padding: spacing.lg,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.danger,
  },
  errorText: { fontSize: 13, color: colors.danger },
  errorActions: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.md },
  errorButton: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    minHeight: 40,
    justifyContent: 'center',
  },
  errorButtonPrimary: { backgroundColor: colors.primary, borderColor: colors.primary },
  errorButtonLabel: { fontWeight: '700', fontSize: 13, color: colors.text.primary },
  noticeText: { fontSize: 13, color: colors.warning, marginTop: spacing.md },
  dropzone: {
    marginTop: spacing.xl,
    padding: spacing.xxl,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    alignItems: 'center',
  },
  dropzoneTitle: { fontSize: 14, fontWeight: '700', color: colors.primary },
  dropzoneHint: { ...typography.hint, color: colors.text.muted, marginTop: spacing.xs },
  fileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  fileName: { fontSize: 13, fontWeight: '600', color: colors.text.primary },
  fileMeta: { fontSize: 12, color: colors.text.subtle, marginTop: 2 },
  fileRemove: { fontSize: 13, fontWeight: '600', color: colors.danger, paddingHorizontal: spacing.sm },
  reviewRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: spacing.sm },
  reviewLabel: { fontSize: 13, color: colors.text.subtle, marginRight: spacing.lg },
  reviewValue: { flex: 1, fontSize: 13, fontWeight: '600', color: colors.text.primary, textAlign: 'right' },
  footer: { padding: spacing.xl, paddingBottom: spacing.xxl, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border },
  footerButtons: { flexDirection: 'row', gap: spacing.md },
  footerBack: {},
  buttonPrimary: {
    backgroundColor: colors.primary,
    paddingVertical: 13,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
  },
  buttonSecondary: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    paddingVertical: 13,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
  },
  buttonPrimaryLabel: { color: colors.surface, fontWeight: '700', fontSize: 14 },
  buttonSecondaryLabel: { color: colors.text.primary, fontWeight: '700', fontSize: 14 },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.5 },
});
