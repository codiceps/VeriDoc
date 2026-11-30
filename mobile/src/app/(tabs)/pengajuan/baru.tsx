import Ionicons from '@expo/vector-icons/Ionicons';
import * as DocumentPicker from 'expo-document-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { type ComponentRef, useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import NetInfo, { useNetInfo } from '@react-native-community/netinfo';

import { createApplication } from '@/api/applications';
import { useAuth } from '@/auth/AuthContext';
import { useDialog } from '@/components/AppDialog';
import { DatePickerField, formatIsoToDisplay, SelectField } from '@/components/FormPickers';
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
import { spacing } from '@/constants/theme';
import { useTheme } from '@/theme/ThemeProvider';
import {
  PHASE_PICK,
  STEP_ISIAN,
  STEP_LAMPIRAN,
  STEP_TINJAU,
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

const WIZARD_STEPS = [
  { stepNum: 1, label: 'Jenis' },
  { stepNum: 2, label: 'Detail' },
  { stepNum: 3, label: 'Lampiran' },
  { stepNum: 4, label: 'Tinjau' },
];

function formatSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '-';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function PengajuanBaruScreen() {
  const { colors } = useTheme();
  const { showDialog } = useDialog();
  const styles = makeStyles(colors);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const netInfo = useNetInfo();
  const queryParams = useLocalSearchParams<{ type?: string }>();

  const reducer = useMemo(() => createFormReducer(user?.name ?? ''), [user?.name]);
  const [state, dispatch] = useReducer(reducer, undefined, () =>
    reducer(undefined as never, { type: 'DISCARD_ALL' } as never),
  );
  const [files, setFiles] = useState<PickedFile[]>([]);
  const [fileNotice, setFileNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const mountedRef = useRef(true);
  const submitInFlightRef = useRef(false);
  const pickerBusyRef = useRef(false);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, () => setKeyboardOpen(true));
    const hideSub = Keyboard.addListener(hideEvent, () => setKeyboardOpen(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const scrollToBottomOnFocus = useCallback(() => {
    setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 150);
  }, []);

  // Pre-select type from navigation param if given (e.g. from Beranda Quick Actions)
  useEffect(() => {
    if (queryParams.type && (queryParams.type === 'surat_aktif_kuliah' || queryParams.type === 'skl')) {
      dispatch({ type: 'SELECT_TYPE', jenis: queryParams.type });
    }
  }, [queryParams.type]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (netInfo.isConnected === true) {
      dispatch({ type: 'CONNECTIVITY_CHANGED', isConnected: true });
    }
  }, [netInfo.isConnected]);

  // Back handling
  const runBackDecision = useCallback(
    (decision: BackDecision) => {
      if (decision.action === 'exit') {
        router.replace('/pengajuan');
        return;
      }
      if (decision.action === 'confirm_discard') {
        showDialog({
          title: 'Buang isian?',
          message: 'Isian yang belum dikirim akan hilang.',
          cancelText: 'Batal',
          confirmText: 'Buang',
          tone: 'danger',
          onConfirm: () => {
            setFiles([]);
            setFileNotice(null);
            dispatch({ type: 'DISCARD_ALL' });
          },
        });
        return;
      }
      if (decision.action === 'back_to_pick') {
        dispatch({ type: 'DISCARD_ALL' });
        return;
      }
      dispatch({ type: 'BACK_STEP' });
    },
    [router, showDialog],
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

  // Lampiran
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

  // Submit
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
    showDialog({
      title: 'Kirim pengajuan?',
      message: `Jenis surat: ${JENIS_SURAT_LABELS[state.jenis as ApplicationType]}.\nPastikan isian dan lampiran sudah benar.`,
      cancelText: 'Batal',
      confirmText: 'Kirim',
      tone: 'primary',
      onConfirm: () => void handleSubmit(),
    });
  };

  // Current wizard step 1..4
  const currentStepNumber =
    state.phase === PHASE_PICK ? 1 : state.step === STEP_ISIAN ? 2 : state.step === STEP_LAMPIRAN ? 3 : 4;

  const visibleError = selectVisibleError(state.submitError, state.step);

  const errorBlock = visibleError ? (
    <View style={styles.errorBlock}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Ionicons name="alert-circle" size={18} color={colors.danger} />
        <Text style={styles.errorText}>{visibleError.message}</Text>
      </View>
      <View style={styles.errorActions}>
        {visibleError.kind === 'before_send' ? (
          <Pressable
            testID="coba-lagi"
            style={({ pressed }) => [styles.errorButton, styles.errorButtonPrimary, pressed && styles.pressed]}
            disabled={submitting}
            onPress={() => void handleSubmit()}>
            <Text style={[styles.errorButtonLabel, { color: '#ffffff' }]}>Coba lagi</Text>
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

  const activeFields = state.jenis ? FORM_FIELDS[state.jenis] : [];

  return (
    <SafeAreaView
      style={[styles.flex, { backgroundColor: colors.background }]}
      edges={['top']}>
      {/* ── App Bar ── */}
      <View style={styles.appBar}>
        <Pressable
          hitSlop={12}
          onPress={() => {
            if (state.phase === PHASE_PICK) {
              router.replace('/pengajuan');
            } else {
              goBack();
            }
          }}
          disabled={submitting}
          style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}>
          <Ionicons name="arrow-back" size={22} color={colors.text.primary} />
        </Pressable>
        <Text style={styles.appBarTitle}>Ajukan Surat</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* ── Steps Indicator ── */}
      <View style={styles.stepsWrap}>
        <View style={styles.stepsBars}>
          {WIZARD_STEPS.map((s) => {
            const isCompleted = currentStepNumber > s.stepNum;
            const isActive = currentStepNumber === s.stepNum;
            return (
              <View
                key={s.stepNum}
                style={[
                  styles.stepBar,
                  (isActive || isCompleted) && { backgroundColor: colors.primary },
                ]}
              />
            );
          })}
        </View>
        <View style={styles.stepsLabels}>
          {WIZARD_STEPS.map((s) => {
            const isActive = currentStepNumber === s.stepNum;
            return (
              <Text
                key={s.stepNum}
                style={[
                  styles.stepLabelText,
                  isActive && { color: colors.primary, fontWeight: '700' },
                ]}>
                {s.label}
              </Text>
            );
          })}
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          ref={scrollRef}
          style={styles.scroll}
          contentContainerStyle={[
            styles.content,
            { paddingBottom: keyboardOpen ? 120 : 32 },
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive">
          {/* ── STEP 1: Pilih Jenis Surat ── */}
          {state.phase === PHASE_PICK && (
            <View>
              <View style={styles.formHead}>
                <Text style={styles.formTitle}>Pilih jenis surat</Text>
                <Text style={styles.formDesc}>Tentukan surat apa yang ingin Anda ajukan.</Text>
              </View>

              {APPLICATION_TYPES.map((item) => {
                const isSelected = state.jenis === item.value;
                const isSkl = item.value === 'skl';
                return (
                  <Pressable
                    key={item.value}
                    testID={`jenis-${item.value}`}
                    onPress={() => dispatch({ type: 'SELECT_TYPE', jenis: item.value })}
                    style={({ pressed }) => [
                      styles.radioCard,
                      isSelected && styles.radioCardSelected,
                      pressed && styles.pressed,
                    ]}>
                    <View style={[styles.radioCircle, isSelected && styles.radioCircleActive]}>
                      {isSelected ? <View style={styles.radioDot} /> : null}
                    </View>
                    <View style={styles.radioIcon}>
                      <Ionicons
                        name={isSkl ? 'school-outline' : 'document-text-outline'}
                        size={20}
                        color={isSelected ? colors.primary : colors.text.secondary}
                      />
                    </View>
                    <View style={styles.flex}>
                      <Text style={[styles.radioTitle, isSelected && { color: colors.primary }]}>
                        {item.label}
                      </Text>
                      <Text style={styles.radioDesc}>{item.description}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}

          {/* ── STEP 2: Detail Permohonan ── */}
          {state.phase !== PHASE_PICK && state.step === STEP_ISIAN && (
            <View>
              <View style={styles.formHead}>
                <Text style={styles.formTitle}>Detail permohonan</Text>
                <Text style={styles.formDesc}>Berikan informasi yang jelas.</Text>
              </View>

              <View style={styles.typeBadge}>
                <Ionicons name="document-text-outline" size={14} color={colors.primary} />
                <Text style={styles.typeBadgeText}>
                  {JENIS_SURAT_LABELS[state.jenis as ApplicationType]}
                </Text>
              </View>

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
              <View style={styles.optionalBox}>
                {OPTIONAL_METADATA_FIELDS.map((field) => (
                  <FieldInput
                    key={field.name}
                    field={field}
                    value={state.values[field.name] ?? ''}
                    error={state.fieldErrors[field.name]}
                    onFocus={scrollToBottomOnFocus}
                    onChangeText={(text) => dispatch({ type: 'SET_VALUE', name: field.name, value: text })}
                  />
                ))}
              </View>
              <Text style={styles.hintText}>
                Nama pemohon diambil otomatis dari data akun Anda dan tetap dapat disesuaikan.
              </Text>
            </View>
          )}

          {/* ── STEP 3: Lampiran ── */}
          {state.phase !== PHASE_PICK && state.step === STEP_LAMPIRAN && (
            <View>
              <View style={styles.formHead}>
                <Text style={styles.formTitle}>Lampiran Dokumen</Text>
                <Text style={styles.formDesc}>
                  Unggah berkas pendukung seperti KRS, KHS, atau bukti pembayaran jika dipersyaratkan.
                </Text>
              </View>

              <Pressable
                testID="pilih-berkas"
                onPress={() => void pickDocuments()}
                style={({ pressed }) => [styles.dropzone, pressed && styles.dropzoneActive]}>
                <View style={styles.dropIco}>
                  <Ionicons name="cloud-upload-outline" size={24} color={colors.primary} />
                </View>
                <Text style={styles.dropTitle}>Pilih file atau sentuh di sini</Text>
                <Text style={styles.dropHint}>PDF, JPG, PNG — maksimal 5 MB per berkas</Text>
              </Pressable>

              {fileNotice ? <Text style={styles.noticeText}>{fileNotice}</Text> : null}

              {files.length > 0 ? (
                <View style={styles.fileList}>
                  {files.map((file, index) => (
                    <View key={`${file.name}-${index}`} style={styles.fileChip}>
                      <Ionicons name="document-attach-outline" size={18} color={colors.primary} />
                      <View style={styles.flex}>
                        <Text style={styles.fileName} numberOfLines={1}>
                          {file.name}
                        </Text>
                        <Text style={styles.fileMeta}>{formatSize(file.size)}</Text>
                      </View>
                      <Pressable hitSlop={10} onPress={() => removeFile(index)}>
                        <Ionicons name="trash-outline" size={18} color={colors.danger} />
                      </Pressable>
                    </View>
                  ))}
                </View>
              ) : null}
            </View>
          )}

          {/* ── STEP 4: Tinjau & Kirim ── */}
          {state.phase !== PHASE_PICK && state.step === STEP_TINJAU && (
            <View>
              <View style={styles.formHead}>
                <Text style={styles.formTitle}>Tinjau & Kirim</Text>
                <Text style={styles.formDesc}>Periksa kelengkapan data sebelum mengirim permohonan.</Text>
              </View>

              <View style={styles.card}>
                <View style={styles.reviewHeader}>
                  <Text style={styles.cardTitle}>
                    {JENIS_SURAT_LABELS[state.jenis as ApplicationType]}
                  </Text>
                  <Pressable
                    testID="ubah-isian"
                    onPress={() => dispatch({ type: 'GO_TO_STEP', step: STEP_ISIAN })}
                    hitSlop={8}
                    style={({ pressed }) => [styles.reviewEditBtn, pressed && styles.pressed]}>
                    <Text style={styles.reviewEditLabel}>Ubah</Text>
                  </Pressable>
                </View>
                {activeFields.map((field) => {
                  const rawVal = state.values[field.name];
                  const displayVal =
                    field.type === 'date' && rawVal ? formatIsoToDisplay(rawVal) : rawVal;
                  return (
                    <ReviewRow
                      key={field.name}
                      label={FIELD_LABELS[field.name] ?? field.name}
                      value={displayVal}
                    />
                  );
                })}
                {state.values.instansi ? (
                  <ReviewRow label="Instansi Penerima" value={state.values.instansi} />
                ) : null}
                {state.values.contact ? (
                  <ReviewRow label="No. WhatsApp" value={state.values.contact} />
                ) : null}
                {state.values.notes ? (
                  <ReviewRow label="Catatan Tambahan" value={state.values.notes} />
                ) : null}
              </View>

              <View style={styles.card}>
                <View style={styles.reviewHeader}>
                  <Text style={styles.cardTitle}>
                    Lampiran ({files.length === 0 ? 'Tidak ada' : `${files.length} berkas`})
                  </Text>
                  <Pressable
                    testID="ubah-lampiran"
                    onPress={() => dispatch({ type: 'GO_TO_STEP', step: STEP_LAMPIRAN })}
                    hitSlop={8}
                    style={({ pressed }) => [styles.reviewEditBtn, pressed && styles.pressed]}>
                    <Text style={styles.reviewEditLabel}>Ubah</Text>
                  </Pressable>
                </View>
                {files.length === 0 ? (
                  <Text style={styles.fileMetaEmpty}>Tidak ada berkas pendukung terlampir.</Text>
                ) : (
                  files.map((file, index) => (
                    <View key={`${file.name}-${index}`} style={styles.reviewFileRow}>
                      <Ionicons name="document-outline" size={16} color={colors.text.secondary} />
                      <Text style={styles.reviewFileName} numberOfLines={1}>
                        {file.name}
                      </Text>
                      <Text style={styles.fileMeta}>{formatSize(file.size)}</Text>
                    </View>
                  ))
                )}
              </View>

              <View style={styles.noticeBox}>
                <Ionicons name="information-circle-outline" size={20} color={colors.info} />
                <Text style={styles.noticeTextInline}>
                  Dengan mengirim, Anda menyatakan informasi ini{' '}
                  <Text style={{ fontWeight: '700', color: colors.text.primary }}>
                    benar dan dapat dipertanggungjawabkan
                  </Text>
                  .
                </Text>
              </View>
            </View>
          )}

          {errorBlock}
        </ScrollView>

        {/* ── Wizard Footer Bar ── */}
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 20) }]}>
          <View style={styles.footerInfo}>
            <Text style={styles.footerStepText}>
              Langkah <Text style={{ fontWeight: '700', color: colors.text.primary }}>{currentStepNumber}</Text> / 4
            </Text>
          </View>
          <View style={styles.footerButtons}>
            {currentStepNumber > 1 ? (
              <Pressable
                onPress={goBack}
                disabled={submitting}
                style={({ pressed }) => [styles.btnOutline, pressed && styles.pressed]}>
                <Text style={styles.btnOutlineLabel}>Kembali</Text>
              </Pressable>
            ) : null}
            <Pressable
              testID="lanjut"
              onPress={() => {
                if (state.phase === PHASE_PICK) {
                  if (!state.jenis) {
                    showDialog({
                      title: 'Pilih Jenis Surat',
                      message: 'Silakan pilih salah satu jenis surat terlebih dahulu.',
                      confirmText: 'Mengerti',
                      showCancel: false,
                      tone: 'primary',
                    });
                    return;
                  }
                  dispatch({ type: 'SELECT_TYPE', jenis: state.jenis });
                  return;
                }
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
                styles.btnPrimary,
                pressed && styles.pressed,
                submitting && styles.disabled,
              ]}>
              {submitting ? (
                <ActivityIndicator color={colors.onBrand} size="small" />
              ) : (
                <Text style={[styles.btnPrimaryLabel, { color: colors.onBrand }]}>
                  {state.step === STEP_TINJAU && state.phase !== PHASE_PICK ? 'Kirim Permohonan' : 'Lanjut'}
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
  onFocus,
  onChangeText,
}: {
  field: FieldDef;
  value: string;
  error?: string;
  onFocus?: () => void;
  onChangeText: (text: string) => void;
}) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>
        {field.label}
        {field.required ? <Text style={{ color: colors.danger }}> *</Text> : ''}
      </Text>
      {field.type === 'select' ? (
        <SelectField
          testID={`input-${field.name}`}
          label={field.label}
          placeholder={field.placeholder}
          value={value}
          options={field.options ?? []}
          hasError={!!error}
          onChange={onChangeText}
        />
      ) : field.type === 'date' ? (
        <DatePickerField
          testID={`input-${field.name}`}
          label={field.label}
          placeholder={field.placeholder}
          value={value}
          hasError={!!error}
          onChange={onChangeText}
        />
      ) : (
        <TextInput
          testID={`input-${field.name}`}
          style={[styles.input, field.multiline && styles.inputMultiline, error ? styles.inputError : null]}
          value={value}
          onChangeText={onChangeText}
          onFocus={onFocus}
          placeholder={field.placeholder}
          placeholderTextColor={colors.text.muted}
          multiline={field.multiline}
          numberOfLines={field.multiline ? 3 : 1}
          keyboardType={field.type === 'numeric' ? 'decimal-pad' : 'default'}
          autoCapitalize="none"
        />
      )}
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
    scroll: {
      flex: 1,
      backgroundColor: colors.background,
    },
    appBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      height: 52,
      paddingHorizontal: spacing.lg,
      backgroundColor: colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.line,
    },
    appBarTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.text.primary,
    },
    iconBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stepsWrap: {
      paddingHorizontal: spacing.xl,
      paddingTop: spacing.md,
      paddingBottom: spacing.sm,
      backgroundColor: colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.line,
    },
    stepsBars: {
      flexDirection: 'row',
      gap: 6,
    },
    stepBar: {
      flex: 1,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.line2,
    },
    stepsLabels: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: 6,
      marginBottom: 2,
    },
    stepLabelText: {
      fontSize: 11,
      fontWeight: '500',
      color: colors.text.subtle,
      flex: 1,
      textAlign: 'center',
    },
    content: {
      padding: spacing.xl,
      paddingBottom: spacing.xl6,
      backgroundColor: colors.background,
    },
    formHead: {
      marginBottom: spacing.xl,
    },
    formTitle: {
      fontSize: 18,
      fontWeight: '700',
      color: colors.text.primary,
    },
    formDesc: {
      fontSize: 13,
      color: colors.text.secondary,
      marginTop: 4,
      lineHeight: 18,
    },
    radioCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      padding: spacing.xl,
      backgroundColor: colors.surface,
      borderWidth: 1.5,
      borderColor: colors.line,
      borderRadius: 14,
      marginBottom: spacing.md,
    },
    radioCardSelected: {
      borderColor: colors.primary,
      backgroundColor: colors.primarySoft,
    },
    radioCircle: {
      width: 20,
      height: 20,
      borderRadius: 10,
      borderWidth: 2,
      borderColor: colors.borderStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    radioCircleActive: {
      borderColor: colors.primary,
    },
    radioDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: colors.primary,
    },
    radioIcon: {
      width: 42,
      height: 42,
      borderRadius: 10,
      backgroundColor: colors.surface2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    radioTitle: {
      fontSize: 15,
      fontWeight: '600',
      color: colors.text.primary,
    },
    radioDesc: {
      fontSize: 12.5,
      color: colors.text.secondary,
      marginTop: 2,
      lineHeight: 17,
    },
    typeBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      alignSelf: 'flex-start',
      backgroundColor: colors.primarySoft,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 8,
      marginBottom: spacing.lg,
    },
    typeBadgeText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.primary,
    },
    field: {
      marginBottom: spacing.lg,
    },
    label: {
      fontSize: 12.5,
      fontWeight: '600',
      color: colors.text.secondary,
      marginBottom: 6,
    },
    input: {
      borderWidth: 1,
      borderColor: colors.line2,
      borderRadius: 12,
      paddingHorizontal: spacing.lg,
      paddingVertical: Platform.OS === 'android' ? 10 : 12,
      fontSize: 14,
      color: colors.text.primary,
      backgroundColor: colors.surface,
    },
    inputMultiline: {
      minHeight: 80,
      textAlignVertical: 'top',
    },
    inputError: {
      borderColor: colors.danger,
    },
    hintText: {
      fontSize: 11.5,
      color: colors.text.muted,
      marginTop: 4,
    },
    fieldError: {
      fontSize: 12,
      color: colors.danger,
      marginTop: 4,
    },
    optionalBox: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.line,
      borderRadius: 14,
      padding: spacing.lg,
      marginBottom: spacing.sm,
    },
    sectionTitle: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.text.primary,
      marginTop: spacing.xl,
      marginBottom: spacing.md,
      letterSpacing: 0.2,
    },
    dropzone: {
      padding: spacing.xxl,
      borderRadius: 14,
      borderWidth: 1.5,
      borderStyle: 'dashed',
      borderColor: colors.line2,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dropzoneActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primarySoft,
    },
    dropIco: {
      width: 48,
      height: 48,
      borderRadius: 12,
      backgroundColor: colors.surface2,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.sm,
    },
    dropTitle: {
      fontSize: 13.5,
      fontWeight: '600',
      color: colors.text.primary,
    },
    dropHint: {
      fontSize: 11.5,
      color: colors.text.muted,
      marginTop: 4,
    },
    fileList: {
      marginTop: spacing.lg,
      gap: spacing.sm,
    },
    fileChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      padding: 12,
      borderRadius: 10,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.line,
    },
    fileName: {
      fontSize: 13,
      fontWeight: '500',
      color: colors.text.primary,
    },
    fileMeta: {
      fontSize: 11,
      color: colors.text.subtle,
      marginTop: 2,
    },
    fileMetaEmpty: {
      fontSize: 12.5,
      color: colors.text.muted,
      fontStyle: 'italic',
      paddingVertical: 4,
    },
    noticeText: {
      fontSize: 12.5,
      color: colors.warning,
      marginTop: spacing.md,
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.line,
      padding: spacing.xl,
      marginBottom: spacing.lg,
    },
    reviewHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      borderBottomWidth: 1,
      borderBottomColor: colors.line,
      paddingBottom: spacing.sm,
      marginBottom: spacing.sm,
    },
    reviewEditBtn: {
      paddingVertical: 2,
      paddingHorizontal: 6,
    },
    reviewEditLabel: {
      fontSize: 12.5,
      fontWeight: '600',
      color: colors.primary,
    },
    cardTitle: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.text.primary,
    },
    reviewRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 8,
      borderBottomWidth: 1,
      borderBottomColor: colors.line,
    },
    reviewLabel: {
      fontSize: 13,
      color: colors.text.secondary,
    },
    reviewValue: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.text.primary,
      textAlign: 'right',
      maxWidth: '60%',
    },
    reviewFileRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingVertical: 6,
    },
    reviewFileName: {
      fontSize: 12.5,
      color: colors.text.primary,
      flex: 1,
    },
    noticeBox: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 10,
      backgroundColor: colors.infoSoft,
      padding: spacing.lg,
      borderRadius: 12,
      marginTop: spacing.sm,
    },
    noticeTextInline: {
      flex: 1,
      fontSize: 12,
      color: colors.text.secondary,
      lineHeight: 17,
    },
    errorBlock: {
      marginTop: spacing.lg,
      padding: spacing.lg,
      borderRadius: 12,
      backgroundColor: colors.errSoft,
      borderWidth: 1,
      borderColor: colors.err,
    },
    errorText: {
      flex: 1,
      fontSize: 13,
      color: colors.danger,
      fontWeight: '500',
    },
    errorActions: {
      flexDirection: 'row',
      gap: spacing.md,
      marginTop: spacing.md,
    },
    errorButton: {
      flex: 1,
      paddingVertical: 9,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.line2,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surface,
    },
    errorButtonPrimary: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    errorButtonLabel: {
      fontSize: 12.5,
      fontWeight: '600',
      color: colors.text.primary,
    },
    footer: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.xl,
      paddingVertical: 12,
      backgroundColor: colors.surface,
      borderTopWidth: 1,
      borderTopColor: colors.line,
    },
    footerInfo: {},
    footerStepText: {
      fontSize: 12.5,
      color: colors.text.secondary,
    },
    footerButtons: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    btnOutline: {
      paddingVertical: 9,
      paddingHorizontal: 16,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.line2,
      backgroundColor: colors.surface,
    },
    btnOutlineLabel: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.text.primary,
    },
    btnPrimary: {
      paddingVertical: 9,
      paddingHorizontal: 20,
      borderRadius: 10,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      minWidth: 110,
    },
    btnPrimaryLabel: {
      fontSize: 13,
      fontWeight: '600',
      color: '#ffffff',
    },
    pressed: {
      opacity: 0.8,
    },
    disabled: {
      opacity: 0.5,
    },
  });
