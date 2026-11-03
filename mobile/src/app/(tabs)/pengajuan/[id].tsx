import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getMyDocument, type DocumentDetail } from '@/api/documents';
import { downloadAndSharePdf, clearPdfCache } from '@/api/pdf';
import {
  pdfErrorFromStatus,
  pdfErrorMessage,
  saveButtonState,
  type PdfErrorCode,
} from '@/utils/pdfFile';
import { ErrorView } from '@/components/ErrorView';
import { LoadingView } from '@/components/LoadingView';
import {
  FIELD_LABELS,
  FORM_FIELDS,
  JENIS_SURAT_LABELS,
  type ApplicationType,
} from '@/constants/applicationForm';
import { colors, radius, spacing, typography } from '@/constants/theme';
import {
  buildTimeline,
  formatDateTimeIndo,
  rejectionInfo,
  statusMeta,
  type TimelineEntry,
} from '@/utils/documentStatus';
import { mapApiError } from '@/utils/apiError';

/**
 * Detail pengajuan (Task 11.2): ringkasan isian, lampiran (nama + ukuran,
 * TANPA unduh), lencana status, alasan penolakan bila ada, dan timeline
 * 4 tahap. Field server sensitif (pdf_path, path lampiran, ip_address,
 * aktor) tidak ditampilkan.
 */
export default function DocumentDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const [document, setDocument] = useState<DocumentDetail | null>(null);
  const [timeline, setTimeline] = useState<TimelineEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savingPdf, setSavingPdf] = useState(false);
  const [pdfNotice, setPdfNotice] = useState<string | null>(null);

  const mountedRef = useRef(true);
  const requestSeqRef = useRef(0);
  const saveInFlightRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      // Batalkan unduhan yang berjalan saat layar ditutup.
      abortRef.current?.abort();
      // Hapus PDF cache HANYA bila tidak ada unduhan/lembar bagikan berjalan.
      if (!saveInFlightRef.current) {
        clearPdfCache();
      }
    };
  }, []);

  const load = useCallback(
    async (mode: 'initial' | 'refresh') => {
      if (!id) return;
      const seq = ++requestSeqRef.current;
      if (mode === 'initial') setLoading(true);
      if (mode === 'refresh') setRefreshing(true);

      try {
        const data = await getMyDocument(id);
        if (!mountedRef.current || seq !== requestSeqRef.current) return;
        setDocument(data.document);
        setTimeline(data.timeline);
        setError(null);
      } catch (err) {
        if (!mountedRef.current || seq !== requestSeqRef.current) return;
        // 403/404 (bukan milik / tidak ada) tampil sama: tidak ditemukan.
        setError(mapDetailError(err));
      } finally {
        if (mountedRef.current && seq === requestSeqRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [id],
  );

  useFocusEffect(
    useCallback(() => {
      mountedRef.current = true;
      void load('initial');
      return () => {
        mountedRef.current = false;
      };
    }, [load]),
  );

  const onRefresh = useCallback(() => {
    void load('refresh');
  }, [load]);

  /** Simpan PDF ke cache privat lalu buka lembar bagikan sistem. */
  const handleSavePdf = useCallback(async () => {
    if (!document || saveInFlightRef.current) return; // cegah double tap
    saveInFlightRef.current = true;
    const controller = new AbortController();
    abortRef.current = controller;
    if (mountedRef.current) {
      setSavingPdf(true);
      setPdfNotice(null);
    }
    try {
      await downloadAndSharePdf(document.jenis_surat, document.id);
      // sukses / batal: tidak perlu pesan
    } catch (err) {
      if (!mountedRef.current) return;
      const code: PdfErrorCode =
        typeof err === 'string' ? (err as PdfErrorCode) : pdfErrorFromStatus((err as { response?: { status?: number } })?.response?.status ?? null);
      setPdfNotice(pdfErrorMessage(code));
    } finally {
      saveInFlightRef.current = false;
      abortRef.current = null;
      if (mountedRef.current) {
        setSavingPdf(false);
      }
    }
  }, [document]);

  if (loading && !document) {
    return <LoadingView message="Memuat detail..." />;
  }

  if (error !== null || !document) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.detailHeader}>
          <BackLink onPress={() => router.back()} />
        </View>
        <ErrorView
          message={error ?? 'Pengajuan tidak ditemukan.'}
          onRetry={() => {
            setError(null);
            void load('initial');
          }}
        />
      </SafeAreaView>
    );
  }

  const fields = (document.data_fields ?? {}) as Record<string, unknown>;
  const uploaded = Array.isArray(fields.uploaded_files) ? (fields.uploaded_files as Record<string, unknown>[]) : [];
  const jenis = document.jenis_surat as ApplicationType;
  const schemaFields = FORM_FIELDS[jenis] ?? [];
  const rej = rejectionInfo(document, timeline);
  const stages = buildTimeline(document, timeline);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.detailHeader}>
        <BackLink onPress={() => router.back()} />
        <StatusChip status={document.status} />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
        <Text style={styles.heading}>
          {JENIS_SURAT_LABELS[jenis] ?? document.jenis_surat}
        </Text>
        <Text style={styles.sub}>Diajukan {formatDateTimeIndo(document.created_at)}</Text>

        {document.status === 'DITOLAK' ? (
          <View style={styles.rejectBox}>
            <Text style={styles.rejectTitle}>Pengajuan ditolak</Text>
            {rej.reason ? <Text style={styles.rejectReason}>Alasan: {rej.reason}</Text> : null}
            {rej.time ? <Text style={styles.rejectTime}>{formatDateTimeIndo(rej.time)}</Text> : null}
          </View>
        ) : null}

        {/* PDF hasil tanda tangan (Task 11.3) — hanya status SELESAI */}
        {(() => {
          const btn = saveButtonState(document.status, document.pdf_path);
          if (btn === 'hidden') {
            return (
              <Text style={styles.pdfHiddenNote}>
                PDF tersedia setelah ditandatangani Kaprodi.
              </Text>
            );
          }
          return (
            <View style={styles.pdfBlock}>
              <Pressable
                testID="simpan-bagikan-pdf"
                onPress={() => void handleSavePdf()}
                disabled={savingPdf || btn === 'unavailable'}
                style={({ pressed }) => [
                  styles.pdfButton,
                  btn === 'unavailable' && styles.pdfButtonDisabled,
                  pressed && !savingPdf && btn === 'active' && styles.pressed as unknown as undefined,
                ]}>
                {savingPdf ? <ActivityIndicator color={colors.surface} /> : <Text style={styles.pdfButtonLabel}>Simpan / Bagikan PDF</Text>}
              </Pressable>
              <Text style={styles.pdfHint}>
                {btn === 'unavailable'
                  ? 'Dokumen sedang diproses.'
                  : "Pilih 'Simpan' atau aplikasi tujuan di lembar yang muncul."}
              </Text>
              {pdfNotice ? <Text style={styles.pdfError}>{pdfNotice}</Text> : null}
            </View>
          );
        })()}

        {/* Ringkasan isian */}
        <Text style={styles.sectionTitle}>Ringkasan Isian</Text>
        <View style={styles.card}>
          {schemaFields.map((field) => (
            <ReviewRow key={field.name} label={FIELD_LABELS[field.name] ?? field.name} value={fields[field.name]} />
          ))}
          {typeof fields.instansi === 'string' && fields.instansi ? (
            <ReviewRow label="Instansi Penerima" value={fields.instansi} />
          ) : null}
          {typeof fields.contact === 'string' && fields.contact ? (
            <ReviewRow label="No. WhatsApp" value={fields.contact} />
          ) : null}
          {typeof fields.notes === 'string' && fields.notes ? (
            <ReviewRow label="Catatan Tambahan" value={fields.notes} />
          ) : null}
        </View>

        {/* Lampiran: hanya nama + ukuran (unduh di Task 11.3) */}
        <Text style={styles.sectionTitle}>Lampiran ({uploaded.length === 0 ? 'tidak ada' : uploaded.length})</Text>
        <View style={styles.card}>
          {uploaded.length === 0 ? (
            <Text style={styles.emptyText}>Tidak ada lampiran dokumen</Text>
          ) : (
            uploaded.map((file, index) => (
              <Text key={index} style={styles.fileMeta} numberOfLines={1}>
                • {String(file.originalName ?? 'berkas')} · {formatSize(typeof file.size === 'number' ? file.size : undefined)}
              </Text>
            ))
          )}
        </View>

        {/* Timeline */}
        <Text style={styles.sectionTitle}>Riwayat Proses</Text>
        <View style={styles.card}>
          {stages.map((stage, index) => (
            <View key={stage.key} style={styles.stageRow}>
              <View style={styles.stageRail}>
                <View
                  style={[
                    styles.stageDot,
                    stage.state === 'done' && styles.stageDotDone,
                    stage.state === 'current' && styles.stageDotCurrent,
                    stage.state === 'error' && styles.stageDotError,
                  ]}>
                  <Text style={styles.stageDotText}>
                    {stage.state === 'error' ? '!' : stage.state === 'done' ? '✓' : index + 1}
                  </Text>
                </View>
                {index < stages.length - 1 ? (
                  <View
                    style={[
                      styles.stageLine,
                      stage.state === 'done' ? styles.stageLineDone : null,
                      stage.state === 'error' ? styles.stageLineError : null,
                    ]}
                  />
                ) : null}
              </View>
              <View style={styles.stageBody}>
                <Text
                  style={[
                    styles.stageTitle,
                    stage.state === 'pending' && styles.stageMuted,
                    stage.state === 'error' && styles.stageErrorText,
                  ]}>
                  {stage.title}
                </Text>
                {stage.note ? (
                  <Text style={[styles.stageNote, stage.state === 'pending' && styles.stageMuted]}>
                    {stage.note}
                  </Text>
                ) : null}
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function BackLink({ onPress }: { onPress: () => void }) {
  return (
    <Pressable hitSlop={12} onPress={onPress}>
      <Text style={styles.backButton}>‹ Kembali</Text>
    </Pressable>
  );
}

function StatusChip({ status }: { status: string }) {
  const meta = statusMeta(status);
  return (
    <View style={[styles.chip, meta.tone === 'error' && styles.chipError, meta.tone === 'done' && styles.chipDone]}>
      <Text style={styles.chipText}>{meta.label}</Text>
    </View>
  );
}

function ReviewRow({ label, value }: { label: string; value: unknown }) {
  const text = typeof value === 'string' && value.trim().length > 0 ? value : '-';
  return (
    <View style={styles.reviewRow}>
      <Text style={styles.reviewLabel}>{label}</Text>
      <Text selectable style={styles.reviewValue}>
        {text}
      </Text>
    </View>
  );
}

function formatSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '-';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function mapDetailError(err: unknown): string {
  const status = (err as { response?: { status?: number } })?.response?.status;
  if (status === 403 || status === 404) {
    return 'Pengajuan tidak ditemukan.';
  }
  return mapApiError(err);
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xxl,
    paddingTop: spacing.lg,
  },
  backButton: { color: colors.primary, fontSize: 14, fontWeight: '600' },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderRadius: radius.sm,
    backgroundColor: '#dbeafe',
    borderWidth: 1,
    borderColor: '#3b82f6',
  },
  chipDone: { backgroundColor: '#dcfce7', borderColor: '#22c55e' },
  chipError: { backgroundColor: '#fee2e2', borderColor: '#ef4444' },
  chipText: { fontSize: 11, fontWeight: '700', color: colors.text.secondary },
  content: { padding: spacing.xxl, paddingBottom: spacing.xl6 },
  heading: { ...typography.title, color: colors.text.primary, marginTop: spacing.sm },
  sub: { fontSize: 13, color: colors.text.secondary, marginTop: spacing.xs },
  sectionTitle: { ...typography.sectionTitle, color: colors.text.primary, marginTop: spacing.xxl, marginBottom: spacing.sm },
  card: {
    padding: spacing.xl,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rejectBox: {
    marginTop: spacing.xl,
    padding: spacing.lg,
    borderRadius: radius.sm,
    backgroundColor: '#fee2e2',
    borderWidth: 1,
    borderColor: '#ef4444',
  },
  rejectTitle: { fontSize: 13, fontWeight: '700', color: '#b91c1c' },
  rejectReason: { fontSize: 13, color: '#b91c1c', marginTop: spacing.xs },
  rejectTime: { fontSize: 11, color: '#b91c1c', marginTop: spacing.xs },
  emptyText: { fontSize: 13, color: colors.text.subtle },
  fileMeta: { fontSize: 12, color: colors.text.subtle, marginTop: 2 },
  reviewRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: spacing.sm },
  reviewLabel: { fontSize: 13, color: colors.text.subtle, marginRight: spacing.lg },
  reviewValue: { flex: 1, fontSize: 13, fontWeight: '600', color: colors.text.primary, textAlign: 'right' },
  stageRow: { flexDirection: 'row', minHeight: 56 },
  stageRail: { alignItems: 'center', width: 32 },
  stageDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stageDotDone: { backgroundColor: '#dcfce7', borderColor: '#22c55e' },
  stageDotCurrent: { backgroundColor: '#dbeafe', borderColor: '#3b82f6' },
  stageDotError: { backgroundColor: '#fee2e2', borderColor: '#ef4444' },
  stageDotText: { fontSize: 11, fontWeight: '700', color: colors.text.secondary },
  stageLine: { flex: 1, width: 2, backgroundColor: colors.border, marginVertical: 2 },
  stageLineDone: { backgroundColor: '#22c55e' },
  stageLineError: { backgroundColor: '#ef4444' },
  stageBody: { flex: 1, paddingBottom: spacing.lg },
  stageTitle: { fontSize: 14, fontWeight: '700', color: colors.text.primary },
  stageNote: { fontSize: 12, color: colors.text.subtle, marginTop: 2 },
  stageMuted: { color: colors.text.muted },
  stageErrorText: { color: '#b91c1c' },
  pdfBlock: { marginTop: spacing.xl },
  pdfButton: {
    backgroundColor: colors.primary,
    paddingVertical: 13,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
  },
  pdfButtonDisabled: { opacity: 0.5 },
  pdfButtonLabel: { color: colors.surface, fontWeight: '700', fontSize: 14 },
  pdfHint: { ...typography.hint, color: colors.text.muted, marginTop: spacing.xs },
  pdfError: { fontSize: 12, color: colors.danger, marginTop: spacing.xs },
  pdfHiddenNote: { ...typography.hint, color: colors.text.muted, marginTop: spacing.xl },
  pressed: { opacity: 0.85 },
});
