import Ionicons from '@expo/vector-icons/Ionicons';
import { CameraView, Camera, type BarcodeScanningResult } from 'expo-camera';
import * as DocumentPicker from 'expo-document-picker';
import { useFocusEffect, router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AppState,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { verifyDocument, type VerifyOutcome, type VerifyResponse } from '@/api/verifyPublic';
import { LoadingView } from '@/components/LoadingView';
import { radius, spacing, typography } from '@/constants/theme';
import { useTheme } from '@/theme/ThemeProvider';
import { extractDocumentId } from '@/utils/qrCode';
import { formatDateIndo } from '@/utils/documentStatus';

/**
 * Pindai QR verifikasi publik (Task 12.2). Hanya Mahasiswa login (guard
 * Stack.Protected di _layout). Klien TIDAK menghitung hash/tanda tangan;
 * hasil dari GET /api/verify/:id ditampilkan apa adanya. Hasil TIDAK disimpan
 * permanen (state lokal saja).
 */
export default function ScanQrScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  // permission: null = belum diminta (tampilkan penjelasan dulu).
  const [permission, setPermission] = useState<'unknown' | 'granted' | 'denied'>('unknown');
  const [canAskAgain, setCanAskAgain] = useState(true);
  const [scannedData, setScannedData] = useState<string | null>(null); // isi QR mentah
  const [manualInput, setManualInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [outcome, setOutcome] = useState<VerifyOutcome | null>(null);
  const [invalidQr, setInvalidQr] = useState(false);
  const scrollRef = useRef<React.ElementRef<typeof ScrollView> | null>(null);
  /** Urutan request manual: respons lama kalah dari yang baru (12.2-fix3). */
  const requestSeqRef = useRef(0);

  // Kunci pemindaian SINKRON via ref (bug 12.2-fix2): satu pindaian = satu
  // request. Ref hanya dibaca/di-set di handler (tidak saat render); untuk
  // render, salinan state kamera digunakan.
  const scannedRef = useRef(false); // hasil sudah ada / sedang diproses
  const inFlightRef = useRef(false); // request verify sedang berjalan
  const [cameraActive, setCameraActive] = useState(false);
  // Render kamera hanya saat layar aktif DAN belum ada hasil (state saja).
  const [hasResult, setHasResult] = useState(false);
  /** Pesan khusus input manual tidak valid (di bawah kolom, tanpa request). */
  const [manualInvalid, setManualInvalid] = useState(false);
  const [manualOpen, setManualOpen] = useState(false); // bagian sekunder lipat
  const [imageNotice, setImageNotice] = useState<string | null>(null); // gagal pindai gambar
  const insets = useSafeAreaInsets();

  useFocusEffect(
    useCallback(() => {
      setCameraActive(true);
      return () => setCameraActive(false); // blur → kamera berhenti
    }, []),
  );

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      setCameraActive(state === 'active');
    });
    return () => sub.remove();
  }, []);

  const requestPermission = useCallback(async () => {
    const { status: st, canAskAgain: ask } = await Camera.requestCameraPermissionsAsync();
    setCanAskAgain(ask);
    setPermission(st === 'granted' ? 'granted' : 'denied');
  }, []);

  const openScanner = useCallback(() => {
    setOutcome(null);
    setInvalidQr(false);
    setScannedData(null);
    setHasResult(false);
    setImageNotice(null);
    scannedRef.current = false; // "Pindai lagi" / tutup hasil
    inFlightRef.current = false;
  }, []);

  const runVerify = useCallback(async (raw: string) => {
    if (inFlightRef.current) return; // request sama sedang berjalan → abaikan
    inFlightRef.current = true;
    const seq = ++requestSeqRef.current; // respons lama kalah dari yang baru
    const documentId = extractDocumentId(raw);
    if (!documentId) {
      inFlightRef.current = false;
      setInvalidQr(true); // "QR bukan dokumen VeriDoc"
      setScannedData(raw);
      setHasResult(true);
      return;
    }
    setLoading(true);
    setScannedData(raw);
    setHasResult(true);
    try {
      const result = await verifyDocument(documentId);
      if (seq !== requestSeqRef.current) return; // kalah oleh submit lebih baru
      setOutcome(result);
    } finally {
      if (seq === requestSeqRef.current) setLoading(false);
      inFlightRef.current = false;
    }
  }, []);

  /** Pilih gambar → pindai QR dari URI (expo-camera scanFromURLAsync).
   * Tanpa izin kamera (pemilih sistem); kunci pemindaian tetap berlaku. */
  const pickAndScanImage = useCallback(async () => {
    if (inFlightRef.current || scannedRef.current) return;
    const picked = await DocumentPicker.getDocumentAsync({ type: 'image/*', copyToCacheDirectory: true, multiple: false });
    if (picked.canceled || !picked.assets || picked.assets.length === 0) return; // batal: diam
    scannedRef.current = true;
    setImageNotice(null);
    setOutcome(null);
    setInvalidQr(false);
    setScannedData(null);
    try {
      const results = await Camera.scanFromURLAsync(picked.assets[0].uri, ['qr']);
      if (!results || results.length === 0) {
        setImageNotice('Kode QR tidak terbaca. Pastikan QR memenuhi sebagian besar gambar (potong gambar lebih dulu).');
        return;
      }
      const documentId = extractDocumentId(results[0].data);
      if (!documentId) {
        setImageNotice('QR bukan dokumen VeriDoc.');
        return;
      }
      await runVerify(results[0].data);
    } catch {
      setImageNotice('Kode QR tidak terbaca. Pastikan QR memenuhi sebagian besar gambar (potong gambar lebih dulu).');
    } finally {
      scannedRef.current = false;
    }
  }, [runVerify]);


  const onBarcodeScanned = useCallback(
    (result: BarcodeScanningResult) => {
      // Kunci SINKRON: cek+set ref SEBELUM setState/await apa pun → frame
      // berikutnya dari kamera tidak memicu request kedua.
      if (scannedRef.current || inFlightRef.current) return;
      scannedRef.current = true;
      void runVerify(result.data);
    },
    [runVerify],
  );

  /**
   * Submit manual = permintaan BERDIRI SENDIRI (12.2-fix3 bug 1): penyebab
   * lama — scannedRef TIDAK di-reset pada jalur manual, jadi submit kedua
   * selalu ditolak guard `scannedRef.current` hingga layar dibuka ulang.
   * Kini: bersihkan hasil/pesan lama, reset kunci di awal, requestSeq membuat
   * respons lama kalah. Tidak perlu "Pindai lagi" untuk memeriksa UUID lain.
   */
  const submitManual = useCallback(() => {
    const raw = manualInput
      .trim()
      .replace(/[\u200B-\u200D\uFEFF]/g, '') // zero-width & BOM
      .replace(/\s+/g, ''); // spasi/newline tersisa
    // Bersihkan hasil/pesan lama SEBELUM apa pun (permintaan baru berdiri sendiri).
    setOutcome(null);
    setInvalidQr(false);
    setScannedData(null);
    setHasResult(false);
    // Reset kunci pindaian: submit manual tidak diblokir hasil lama.
    scannedRef.current = false;
    if (raw.length === 0) {
      setManualInvalid(true); // pesan di bawah kolom, TANPA request backend
      requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
      return;
    }
    setManualInvalid(false);
    if (inFlightRef.current) return; // request sedang berjalan → abaikan
    void runVerify(raw).then(() => {
      Keyboard.dismiss();
      requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
    });
  }, [manualInput, runVerify]);

  /** Pesan invalid manual hilang saat teks diubah. */
  const onChangeManual = useCallback((v: string) => {
    setManualInput(v);
    setManualInvalid(false);
  }, []);

  // ---------- Tampilan ----------

  if (permission === 'unknown') {
    // Penjelasan SEBELUM meminta izin.
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.heading}>Pindai QR</Text>
          <Text style={styles.sub}>
            Pindai kode QR pada dokumen PDF VeriDoc untuk memeriksa keasliannya.
            Kamera hanya digunakan untuk memindai QR.
          </Text>
          <Pressable testID="izinkan-kamera" onPress={() => void requestPermission()} style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
            <Text style={styles.buttonLabel}>Izinkan kamera</Text>
          </Pressable>
          <Pressable onPress={() => router.back()} style={({ pressed }) => [styles.buttonOutline, pressed && styles.pressed]}>
            <Text style={styles.buttonOutlineLabel}>Kembali</Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (permission === 'denied') {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.heading}>Kamera tidak diizinkan</Text>
          <Text style={styles.sub}>
            Untuk memindai QR, berikan izin kamera pada pengaturan sistem.
          </Text>
          {canAskAgain ? (
            <Pressable onPress={() => void requestPermission()} style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
              <Text style={styles.buttonLabel}>Coba minta izin lagi</Text>
            </Pressable>
          ) : (
            <Pressable testID="buka-pengaturan-kamera" onPress={() => void Linking.openSettings()} style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
              <Text style={styles.buttonLabel}>Buka pengaturan sistem</Text>
            </Pressable>
          )}
          <ManualInput value={manualInput} onChangeText={setManualInput} onSubmit={submitManual} />
          <Pressable onPress={() => router.back()} style={({ pressed }) => [styles.buttonOutline, pressed && styles.pressed]}>
            <Text style={styles.buttonOutlineLabel}>Kembali</Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.safe}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[styles.content, { paddingBottom: styles.content.paddingBottom + insets.bottom }]}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}>
        <View style={styles.headerRow}>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <Text style={styles.back}>‹ Kembali</Text>
          </Pressable>
          <Text style={styles.headingSmall}>Pindai QR</Text>
        </View>

        {cameraActive && !hasResult && !invalidQr ? (
          <CameraView
            style={styles.camera}
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={onBarcodeScanned}
          />
        ) : (
          <View style={[styles.camera, styles.cameraOff]}>
            <Text style={styles.cameraOffText}>Kamera tidak aktif</Text>
          </View>
        )}

        {invalidQr ? (
          <View style={[styles.card, styles.cardWarn]}>
            <Text style={styles.cardTitle}>QR bukan dokumen VeriDoc</Text>
            <Text style={styles.cardDesc}>Kode yang dipindai tidak dikenali sebagai dokumen VeriDoc.</Text>
          </View>
        ) : null}

        {loading ? <LoadingView message="Memeriksa dokumen..." /> : null}

        {outcome?.kind === 'result' ? <ResultCard data={outcome.data} /> : null}
        {outcome?.kind === 'not_found' ? (
          <View style={[styles.card, styles.cardError]}>
            <Text style={styles.cardTitle}>Dokumen tidak ditemukan</Text>
            <Text style={styles.cardDesc}>Tidak ada dokumen VeriDoc dengan ID pada QR ini.</Text>
          </View>
        ) : null}
        {outcome?.kind === 'rate_limited' ? (
          <View style={[styles.card, styles.cardWarn]}>
            <Text style={styles.cardTitle}>Terlalu banyak permintaan</Text>
            <Text style={styles.cardDesc}>{outcome.message}</Text>
            <RetryButton onRetry={() => scannedData && void runVerify(scannedData)} />
          </View>
        ) : null}
        {outcome?.kind === 'network' ? (
          <View style={[styles.card, styles.cardWarn]}>
            <Text style={styles.cardTitle}>Gagal memeriksa</Text>
            <Text style={styles.cardDesc}>{outcome.message}</Text>
            <RetryButton onRetry={() => scannedData && void runVerify(scannedData)} />
          </View>
        ) : null}

        {(outcome !== null || invalidQr) && scannedData !== null ? (
          <Pressable testID="pindai-lagi" onPress={openScanner} style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
            <Text style={styles.buttonLabel}>Pindai lagi</Text>
          </Pressable>
        ) : null}

        <Pressable
          testID="pilih-gambar-qr"
          onPress={() => void pickAndScanImage()}
          disabled={loading}
          style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed, loading && styles.buttonDisabled]}>
          <Ionicons name="image-outline" size={18} color={colors.primary} />
          <Text style={styles.secondaryButtonLabel}>Pilih gambar QR</Text>
        </Pressable>
        {imageNotice ? <Text style={styles.imageNotice}>{imageNotice}</Text> : null}

        <Pressable
          testID="toggle-manual"
          onPress={() => setManualOpen((v) => !v)}
          style={({ pressed }) => [styles.manualToggle, pressed && styles.pressed]}>
          <Text style={styles.manualToggleLabel}>
            {manualOpen ? '− Sembunyikan kode manual' : '+ Masukkan kode manual'}
          </Text>
        </Pressable>
        {manualOpen ? (
        <ManualInput
          value={manualInput}
          onChangeText={onChangeManual}
          onSubmit={submitManual}
          loading={loading}
          invalid={manualInvalid}
          onLayout={() => {
            // Kolom isian + tombol harus terlihat saat keyboard muncul (Android).
            requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
          }}
        />
        ) : null}
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** Input manual: tempel UUID atau URL verifikasi (validasi pola sama dengan QR). */
function ManualInput(props: {
  value: string;
  onChangeText: (v: string) => void;
  onSubmit: () => void;
  loading?: boolean;
  invalid?: boolean;
  onLayout?: () => void;
}) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  return (
    <View style={styles.manualWrap} onLayout={props.onLayout}>
      <Text style={styles.manualTitle}>Atau masukkan kode / URL manual</Text>
      <TextInput
        style={styles.input}
        value={props.value}
        onChangeText={props.onChangeText}
        placeholder="UUID atau URL /verify/..."
        placeholderTextColor={colors.text.subtle}
        autoCapitalize="none"
        autoCorrect={false}
        textContentType="URL"
        multiline
        onFocus={props.onLayout}
        testID="input-manual-verifikasi"
      />
      {props.invalid ? (
        <Text testID="pesan-invalid-manual" style={styles.invalidMessage}>
          Teks ini bukan kode atau URL verifikasi VeriDoc. Tempel UUID dokumen
          atau URL yang berakhir /verify/uuid.
        </Text>
      ) : null}
      <Pressable
        testID="periksa-manual"
        onPress={props.onSubmit}
        disabled={props.loading}
        style={({ pressed }) => [
          styles.button,
          pressed && styles.pressed,
          props.loading && styles.buttonDisabled,
        ]}>
        <Text style={styles.buttonLabel}>{props.loading ? 'Memeriksa...' : 'Periksa'}</Text>
      </Pressable>
    </View>
  );
}

function RetryButton({ onRetry }: { onRetry: () => void }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  return (
    <Pressable onPress={onRetry} style={({ pressed }) => [styles.retryButton, pressed && styles.pressed]}>
      <Text style={styles.retryLabel}>Coba lagi</Text>
    </Pressable>
  );
}

/** Kartu hasil: status keseluruhan, verification_details lengkap, fields, sertifikat. */
function ResultCard({ data }: { data: VerifyResponse }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const details = data.verification_details;
  const detailItems: [string, boolean][] = [
    ['Semua field cocok', details.all_fields_match],
    ['Root hash cocok', details.root_hash_match],
    ['Tanda tangan valid', details.signature_valid],
    ['Rantai sertifikat valid', details.chain_valid],
  ];
  const notSigned = !data.verified && !details.signature_valid && !details.root_hash_match
    && details.all_fields_match && data.fields.every((f) => f.status === 'VALID');

  const tone = data.verified ? styles.cardOk : notSigned ? styles.cardNeutral : styles.cardError;
  const title = data.verified
    ? 'Dokumen terverifikasi'
    : notSigned
      ? 'Belum dapat diverifikasi'
      : 'Dokumen tidak valid';

  return (
    <View style={[styles.card, tone]}>
      <Text style={styles.cardTitle}>{title}</Text>
      <Text style={styles.cardDesc}>{data.message}</Text>

      <Text style={styles.sectionTitle}>Detail pemeriksaan</Text>
      {detailItems.map(([label, ok]) => (
        <Text key={label} style={[styles.bullet, ok ? styles.textOk : styles.textError]}>
          {ok ? '✓' : '✕'} {label}: {ok ? 'ya' : 'tidak'}
        </Text>
      ))}
      <Text
        style={[
          styles.bullet,
          details.certificate_status === 'AKTIF' ? styles.textOk : styles.textError,
        ]}>
        {details.certificate_status === 'AKTIF' ? '✓' : '✕'} Sertifikat: {details.certificate_status}
      </Text>

      <Text style={styles.sectionTitle}>Isi dokumen</Text>
      {data.fields.map((field) => (
        <View key={field.fieldName} style={styles.fieldRow}>
          <Text style={styles.fieldName}>
            {field.fieldName}
            {field.status !== 'VALID' ? ` (${field.status})` : ''}
          </Text>
          <Text style={[styles.fieldValue, field.status === 'TIDAK_VALID' && styles.textError]}>
            {field.value}
          </Text>
        </View>
      ))}

      <Text style={styles.sectionTitle}>Penandatangan</Text>
      <Text style={styles.bullet}>Ditandatangani untuk: {data.certificate_info.issued_to}</Text>
      <Text style={styles.bullet}>Penerbit: {data.certificate_info.issuer}</Text>
      <Text style={styles.bullet}>Berlaku: {formatDateIndo(data.certificate_info.valid_from)} — {formatDateIndo(data.certificate_info.valid_until)}</Text>
    </View>
  );
}

const makeStyles = (colors: typeof import('@/constants/theme').colors) =>
  StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.xxl, paddingBottom: spacing.xl6, flexGrow: 1 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  back: { fontSize: 15, color: colors.primary, fontWeight: '700' },
  heading: { ...typography.heading, color: colors.text.primary },
  headingSmall: { ...typography.heading, color: colors.text.primary, fontSize: 18 },
  sub: { fontSize: 13, color: colors.text.secondary, marginTop: spacing.sm },
  camera: { marginTop: spacing.lg, width: '100%', aspectRatio: 3 / 4, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.text.primary },
  cameraOff: { alignItems: 'center', justifyContent: 'center' },
  cameraOffText: { color: colors.surface, fontSize: 12 },
  card: {
    marginTop: spacing.lg,
    padding: spacing.xl,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardOk: { borderColor: colors.ok, backgroundColor: colors.okSoft },
  cardError: { borderColor: colors.danger, backgroundColor: colors.errSoft },
  cardWarn: { borderColor: colors.warning, backgroundColor: colors.warnSoft },
  cardNeutral: { borderColor: colors.borderStrong, backgroundColor: colors.surface },
  cardTitle: { fontSize: 16, fontWeight: '800', color: colors.text.primary },
  cardDesc: { fontSize: 12, color: colors.text.secondary, marginTop: spacing.xs },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: colors.text.primary, marginTop: spacing.lg },
  bullet: { fontSize: 12, color: colors.text.secondary, marginTop: spacing.xs },
  textOk: { color: colors.ok },
  textError: { color: colors.danger },
  fieldRow: { marginTop: spacing.sm, gap: 2 },
  fieldName: { fontSize: 12, fontWeight: '700', color: colors.text.primary },
  fieldValue: { fontSize: 12, color: colors.text.secondary },
  invalidMessage: {
    fontSize: 12,
    color: colors.danger,
    marginTop: spacing.xs,
    lineHeight: 18,
  },
  manualWrap: { marginTop: spacing.xxl, gap: spacing.sm },
  manualTitle: { fontSize: 13, fontWeight: '700', color: colors.text.primary },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    padding: spacing.md,
    fontSize: 13,
    color: colors.text.primary,
    minHeight: 60,
    textAlignVertical: 'top',
  },
  button: {
    marginTop: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
  },
  buttonOutline: {
    marginTop: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
  },
  buttonOutlineLabel: { fontSize: 14, fontWeight: '700', color: colors.text.secondary },
  pressed: { opacity: 0.85 },
  buttonLabel: { fontSize: 14, fontWeight: '700', color: colors.surface },
  retryButton: {
    marginTop: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
  },
  retryLabel: { fontSize: 14, fontWeight: '700', color: colors.text.primary },
  buttonDisabled: { opacity: 0.6 },
  secondaryButton: {
    marginTop: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  secondaryButtonLabel: { fontSize: 13, fontWeight: '700', color: colors.primary },
  imageNotice: {
    marginTop: spacing.sm,
    fontSize: 12,
    color: colors.danger,
    lineHeight: 18,
  },
  manualToggle: {
    marginTop: spacing.md,
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  manualToggleLabel: { fontSize: 13, fontWeight: '600', color: colors.text.secondary },
});
