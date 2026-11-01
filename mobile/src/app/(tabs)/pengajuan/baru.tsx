import * as DocumentPicker from 'expo-document-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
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
import NetInfo from '@react-native-community/netinfo';

import { createApplication } from '@/api/applications';
import { useAuth } from '@/auth/AuthContext';
import {
  APPLICATION_TYPES,
  FIELD_LABELS,
  FORM_FIELDS,
  JENIS_SURAT_LABELS,
  OPTIONAL_METADATA_FIELDS,
  initialFormValues,
  mapServerFieldErrors,
  normalizeIpk,
  validateFormValues,
  validatePickedFile,
  type ApplicationType,
  type FieldDef,
  type FormValues,
  type PickedFile,
} from '@/constants/applicationForm';
import { colors, radius, spacing, typography } from '@/constants/theme';
import { mapApiError } from '@/utils/apiError';

const STEP_JENIS = 1;
const STEP_ISIAN = 2;
const STEP_LAMPIRAN = 3;
const STEP_TINJAU = 4;
const LAST_STEP = 4;

const UNCERTAIN_DELIVERY_MESSAGE =
  'Status pengiriman tidak pasti. Periksa daftar pengajuan sebelum mengirim ulang.';
const OFFLINE_SUBMIT_MESSAGE = 'Tidak ada koneksi internet. Pengajuan belum dikirim, coba lagi nanti.';

function formatSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '-';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function PengajuanBaruScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ jenis?: string }>();
  const { user } = useAuth();

  const initialJenis: ApplicationType =
    params.jenis === 'skl' || params.jenis === 'surat_aktif_kuliah' ? params.jenis : 'surat_aktif_kuliah';

  const [step, setStep] = useState(STEP_JENIS);
  const [jenis, setJenis] = useState<ApplicationType>(initialJenis);
  const [values, setValues] = useState<FormValues>(() => ({
    ...initialFormValues(),
    nama_lengkap: user?.name ?? '',
  }));
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [files, setFiles] = useState<PickedFile[]>([]);
  const [fileNotice, setFileNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ id: string; jenis_surat: string } | null>(null);

  const submitInFlightRef = useRef(false);
  const mountedRef = useRef(true);
  const pickerBusyRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  /** Isian dianggap kotor bila ada nilai selain nama_lengkap (pra-isi profil). */
  const isDirty =
    files.length > 0 ||
    Object.entries(values).some(([key, value]) => key !== 'nama_lengkap' && value.trim().length > 0);

  const resetForm = useCallback(() => {
    setStep(STEP_JENIS);
    setJenis(initialJenis);
    setValues({ ...initialFormValues(), nama_lengkap: user?.name ?? '' });
    setFieldErrors({});
    setFiles([]);
    setFileNotice(null);
    setSubmitError(null);
    setCreated(null);
  }, [initialJenis, user?.name]);

  const goBackStep = useCallback(() => {
    if (step > STEP_JENIS) {
      setStep(step - 1);
      return;
    }
    if (isDirty) {
      Alert.alert('Buang isian?', 'Isian yang belum dikirim akan hilang.', [
        { text: 'Batal', style: 'cancel' },
        { text: 'Buang', style: 'destructive', onPress: () => router.back() },
      ]);
      return;
    }
    router.back();
  }, [step, isDirty, router]);

  // Tombol back Android: mundur satu langkah; dari langkah pertama dengan isian
  // terisi, minta konfirmasi "Buang isian?".
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (created) {
        return false; // layar sukses: biarkan kembali ke landing
      }
      goBackStep();
      return true;
    });
    return () => subscription.remove();
  }, [goBackStep, created]);

  const setValue = (name: string, value: string) => {
    setValues((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => {
      if (!prev[name]) return prev;
      const next = { ...prev };
      delete next[name];
      return next;
    });
  };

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
        // Guard ukuran cadangan bila DocumentPicker tidak melaporkan size.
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
        rejected.length > 0
          ? rejected.join(' ')
          : accepted.length > 0
            ? `${accepted.length} berkas ditambahkan.`
            : null,
      );
    } finally {
      pickerBusyRef.current = false;
    }
  };

  const validateIsian = (): boolean => {
    const errors = validateFormValues(jenis, values);
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async () => {
    if (submitInFlightRef.current) return;

    // Cek koneksi SEBELUM mengirim. Gagal karena offline sejak awal boleh
    // dicoba lagi tanpa risiko (request belum pernah terkirim).
    const net = await NetInfo.fetch();
    if (!net.isConnected) {
      setSubmitError(OFFLINE_SUBMIT_MESSAGE);
      return;
    }

    submitInFlightRef.current = true;
    setSubmitting(true);
    setSubmitError(null);

    try {
      const result = await createApplication({ jenisSurat: jenis, values, files });
      if (!mountedRef.current) return;
      setCreated({ id: result.id, jenis_surat: result.jenis_surat });
      setFiles([]);
    } catch (err) {
      if (!mountedRef.current) return;

      // 400: petakan pesan "Field <nama> wajib diisi ..." ke field terkait.
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 400) {
        const serverErrors = (err as { response?: { data?: { errors?: unknown } } })?.response?.data?.errors;
        const mapped = mapServerFieldErrors(serverErrors);
        if (Object.keys(mapped.fieldErrors).length > 0 || mapped.generalMessage) {
          setStep(STEP_ISIAN);
          setFieldErrors(mapped.fieldErrors);
          setSubmitError(mapped.generalMessage ?? 'Periksa kembali isian yang ditandai.');
          return;
        }
      }

      // 413: berkas melebihi batas server → kembali ke langkah lampiran.
      if (status === 413) {
        setStep(STEP_LAMPIRAN);
        setSubmitError('Ukuran file melebihi batas maksimum 5MB.');
        return;
      }

      // Tanpa respons HTTP: timeout / koneksi putus SETELAH request terkirim.
      // Backend tidak punya idempotensi, jadi JANGAN menawarkan kirim ulang
      // otomatis — pengguna harus cek daftar pengajuan dulu.
      if (!(err as { response?: unknown }).response) {
        const netNow = await NetInfo.fetch();
        setSubmitError(netNow.isConnected ? UNCERTAIN_DELIVERY_MESSAGE : OFFLINE_SUBMIT_MESSAGE);
        return;
      }

      setSubmitError(mapApiError(err));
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
      `Jenis surat: ${JENIS_SURAT_LABELS[jenis]}.\nPastikan isian dan lampiran sudah benar.`,
      [
        { text: 'Batal', style: 'cancel' },
        { text: 'Kirim', onPress: () => void handleSubmit() },
      ],
    );
  };

  // ── Layar sukses ───────────────────────────────────────────────────────────
  if (created) {
    return (
      <View style={styles.successContainer}>
        <Text style={styles.successIcon}>✓</Text>
        <Text style={styles.successTitle}>Pengajuan terkirim</Text>
        <Text style={styles.successSub}>
          {JENIS_SURAT_LABELS[jenis]} Anda sudah masuk dan menunggu verifikasi BAAK.
        </Text>
        <View style={styles.successCard}>
          <Text style={styles.successIdLabel}>ID Pengajuan</Text>
          <Text selectable style={styles.successId}>
            {created.id}
          </Text>
        </View>
        <Pressable
          testID="buat-pengajuan-lain"
          style={({ pressed }) => [styles.buttonSecondary, pressed && styles.pressed]}
          onPress={resetForm}>
          <Text style={styles.buttonSecondaryLabel}>Buat pengajuan lain</Text>
        </Pressable>
        <Pressable
          testID="ke-beranda"
          style={({ pressed }) => [styles.buttonPrimary, pressed && styles.pressed]}
          onPress={() => router.replace('/')}>
          <Text style={styles.buttonPrimaryLabel}>Ke Beranda</Text>
        </Pressable>
      </View>
    );
  }

  // ── Form multi-langkah ─────────────────────────────────────────────────────
  const activeFields = FORM_FIELDS[jenis];

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'android' ? undefined : 'padding'}
      keyboardVerticalOffset={0}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled">
        <View style={styles.headerRow}>
          <Pressable hitSlop={12} onPress={goBackStep} disabled={submitting}>
            <Text style={styles.backButton}>‹ Kembali</Text>
          </Pressable>
          <Text style={styles.stepLabel}>
            Langkah {step} dari {LAST_STEP}
          </Text>
        </View>
        <Text style={styles.heading}>
          {step === STEP_JENIS && 'Pilih Jenis Surat'}
          {step === STEP_ISIAN && JENIS_SURAT_LABELS[jenis]}
          {step === STEP_LAMPIRAN && 'Lampiran Dokumen'}
          {step === STEP_TINJAU && 'Tinjau & Kirim'}
        </Text>

        {/* Langkah 1 — jenis surat */}
        {step === STEP_JENIS &&
          APPLICATION_TYPES.map((item) => (
            <Pressable
              key={item.value}
              testID={`jenis-${item.value}`}
              onPress={() => {
                setJenis(item.value);
                setFieldErrors({});
              }}
              style={({ pressed }) => [
                styles.card,
                jenis === item.value && styles.cardSelected,
                pressed && styles.pressed,
              ]}>
              <Text style={styles.cardTitle}>{item.label}</Text>
              <Text style={styles.cardDesc}>{item.description}</Text>
              {jenis === item.value ? <Text style={styles.cardChecked}>Dipilih</Text> : null}
            </Pressable>
          ))}

        {/* Langkah 2 — isian */}
        {step === STEP_ISIAN && (
          <View>
            {activeFields.map((field) => (
              <FieldInput
                key={field.name}
                field={field}
                value={values[field.name] ?? ''}
                error={fieldErrors[field.name]}
                onChangeText={(text) => setValue(field.name, text)}
              />
            ))}
            <Text style={styles.sectionTitle}>Informasi Tambahan (Opsional)</Text>
            {OPTIONAL_METADATA_FIELDS.map((field) => (
              <FieldInput
                key={field.name}
                field={field}
                value={values[field.name] ?? ''}
                error={fieldErrors[field.name]}
                onChangeText={(text) => setValue(field.name, text)}
              />
            ))}
            <Text style={styles.hintText}>
              Nama diambil dari profil dan tetap dapat diubah, sama seperti di web.
            </Text>
          </View>
        )}

        {/* Langkah 3 — lampiran */}
        {step === STEP_LAMPIRAN && (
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
                <Pressable
                  hitSlop={10}
                  onPress={() => setFiles((prev) => prev.filter((_, i) => i !== index))}>
                  <Text style={styles.fileRemove}>Hapus</Text>
                </Pressable>
              </View>
            ))}
          </View>
        )}

        {/* Langkah 4 — tinjau & kirim */}
        {step === STEP_TINJAU && (
          <View>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{JENIS_SURAT_LABELS[jenis]}</Text>
              {activeFields.map((field) => (
                <ReviewRow key={field.name} label={FIELD_LABELS[field.name] ?? field.name} value={values[field.name]} />
              ))}
              {values.instansi ? <ReviewRow label="Instansi Penerima" value={values.instansi} /> : null}
              {values.contact ? <ReviewRow label="No. WhatsApp" value={values.contact} /> : null}
              {values.notes ? <ReviewRow label="Catatan Tambahan" value={values.notes} /> : null}
            </View>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>
                Lampiran ({files.length === 0 ? 'tidak ada' : files.length})
              </Text>
              {files.map((file, index) => (
                <Text key={`${file.name}-${index}`} style={styles.fileMeta} numberOfLines={1}>
                  • {file.name} · {formatSize(file.size)}
                </Text>
              ))}
            </View>
            {submitError ? <Text style={styles.errorText}>{submitError}</Text> : null}
          </View>
        )}
      </ScrollView>

      <View style={styles.footer}>
        {submitError && step !== STEP_TINJAU ? <Text style={styles.errorText}>{submitError}</Text> : null}
        <View style={styles.footerButtons}>
          {step > STEP_JENIS && (
            <Pressable
              onPress={goBackStep}
              disabled={submitting}
              style={({ pressed }) => [styles.buttonSecondary, styles.footerBack, pressed && styles.pressed]}>
              <Text style={styles.buttonSecondaryLabel}>Kembali</Text>
            </Pressable>
          )}
          <Pressable
            testID="lanjut"
            onPress={() => {
              if (step === STEP_ISIAN && !validateIsian()) return;
              if (step === STEP_TINJAU) {
                confirmSubmit();
                return;
              }
              setStep(step + 1);
            }}
            disabled={submitting}
            style={({ pressed }) => [
              styles.buttonPrimary,
              styles.flex,
              pressed && styles.pressed,
              submitting && styles.disabled,
            ]}>
            {submitting ? (
              <ActivityIndicator color={colors.surface} />
            ) : (
              <Text style={styles.buttonPrimaryLabel}>
                {step === STEP_TINJAU ? 'Kirim Pengajuan' : 'Lanjut'}
              </Text>
            )}
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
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
        editable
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
  return (
    <View style={styles.reviewRow}>
      <Text style={styles.reviewLabel}>{label}</Text>
      <Text style={styles.reviewValue}>{value && value.trim().length > 0 ? value : '—'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: spacing.xxl, paddingBottom: spacing.xl6, backgroundColor: colors.background, flexGrow: 1 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backButton: { color: colors.primary, fontSize: 14, fontWeight: '600' },
  stepLabel: { ...typography.hint, color: colors.text.muted },
  heading: { ...typography.title, color: colors.text.primary, marginTop: spacing.sm },
  sub: { fontSize: 13, color: colors.text.secondary, marginTop: spacing.sm },
  sectionTitle: { ...typography.sectionTitle, color: colors.text.primary, marginTop: spacing.xxl, marginBottom: spacing.xs },
  card: {
    marginTop: spacing.xl,
    padding: spacing.xl,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardSelected: { borderColor: colors.primary, borderWidth: 2 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: colors.text.primary },
  cardDesc: { fontSize: 13, color: colors.text.secondary, marginTop: spacing.xs },
  cardChecked: { marginTop: spacing.sm, fontSize: 12, fontWeight: '700', color: colors.primary },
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
  errorText: { fontSize: 13, color: colors.danger, marginTop: spacing.md },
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
  footerBack: { flex: 0 },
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
  successContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xxl, backgroundColor: colors.background },
  successIcon: { fontSize: 44, color: colors.primary, fontWeight: '800' },
  successTitle: { ...typography.heading, color: colors.text.primary, marginTop: spacing.md },
  successSub: { fontSize: 13, color: colors.text.secondary, textAlign: 'center', marginTop: spacing.sm },
  successCard: {
    marginTop: spacing.xxl,
    padding: spacing.xl,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignSelf: 'stretch',
    alignItems: 'center',
  },
  successIdLabel: { fontSize: 11, color: colors.text.subtle },
  successId: { fontSize: 16, fontWeight: '700', color: colors.text.primary, marginTop: spacing.xs },
});
