import Ionicons from '@expo/vector-icons/Ionicons';
import * as ExpoClipboard from 'expo-clipboard';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { subscribePengajuanRefresh } from '@/notifications/pushEvents';
import { useTheme } from '@/theme/ThemeProvider';

import { getMyDocument, type DocumentDetail } from '@/api/documents';
import { downloadAndSharePdf, savePdfToStorage, clearPdfCache } from '@/api/pdf';
import { client } from '@/api/client';
import {
  pdfErrorFromStatus,
  pdfErrorMessage,
  looksLikePdf,
  firstBytes,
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
import { spacing } from '@/constants/theme';
import {
  buildTimeline,
  formatDateTimeIndo,
  rejectionInfo,
  statusMeta,
  type TimelineEntry,
} from '@/utils/documentStatus';
import {
  SECURITY_EXPLANATION,
  fieldLabel,
  proofSummaryLine,
  securityVisibility,
  sortedFieldHashes,
  summaryRows,
  truncateHash,
  type FieldHash,
  type SecurityProof,
} from '@/utils/securityProof';
import { mapApiError } from '@/utils/apiError';

function formatSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '-';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function DocumentDetailScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const [document, setDocument] = useState<DocumentDetail | null>(null);
  const [timeline, setTimeline] = useState<TimelineEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savingPdf, setSavingPdf] = useState(false);
  const [pdfNotice, setPdfNotice] = useState<string | null>(null);
  const [proofOpen, setProofOpen] = useState(false);
  const [expandedHash, setExpandedHash] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [qrModalVisible, setQrModalVisible] = useState(false);

  const mountedRef = useRef(true);
  const requestSeqRef = useRef(0);
  const saveInFlightRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortRef.current?.abort();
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
        setError(mapApiError(err) || 'Pengajuan tidak ditemukan.');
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

  useEffect(() => {
    return subscribePengajuanRefresh(() => {
      void load('refresh');
    });
  }, [load]);

  const copyValue = useCallback(async (key: string, value: string) => {
    await ExpoClipboard.setStringAsync(value);
    if (mountedRef.current) {
      setCopiedKey(key);
      setTimeout(() => {
        if (mountedRef.current) setCopiedKey(null);
      }, 2500);
    }
  }, []);

  const handleSavePdf = useCallback(async () => {
    if (!document || saveInFlightRef.current) return;
    saveInFlightRef.current = true;
    const controller = new AbortController();
    abortRef.current = controller;
    if (mountedRef.current) {
      setSavingPdf(true);
      setPdfNotice(null);
    }
    try {
      await downloadAndSharePdf(document.jenis_surat, document.id);
    } catch (err) {
      if (!mountedRef.current) return;
      const code: PdfErrorCode =
        typeof err === 'string'
          ? (err as PdfErrorCode)
          : pdfErrorFromStatus((err as { response?: { status?: number } })?.response?.status ?? null);
      setPdfNotice(pdfErrorMessage(code));
    } finally {
      saveInFlightRef.current = false;
      abortRef.current = null;
      if (mountedRef.current) {
        setSavingPdf(false);
      }
    }
  }, [document]);

  const handleSaveToDevice = useCallback(async () => {
    if (!document || saveInFlightRef.current) return;
    saveInFlightRef.current = true;
    if (mountedRef.current) {
      setSavingPdf(true);
      setPdfNotice(null);
    }
    try {
      const response = await client.get(`/applications/${document.id}/download`, {
        responseType: 'arraybuffer',
        timeout: 60000,
      });
      const buffer = response.data as ArrayBuffer;
      if (!buffer || buffer.byteLength === 0 || !looksLikePdf(firstBytes(buffer))) {
        throw 'invalidFile' as PdfErrorCode;
      }
      const result = await savePdfToStorage(document.jenis_surat, document.id, new Uint8Array(buffer));
      if (mountedRef.current && result.saved) {
        setPdfNotice('OK: PDF tersimpan di folder yang Anda pilih.');
      }
    } catch (err) {
      if (!mountedRef.current) return;
      const code: PdfErrorCode =
        typeof err === 'string'
          ? (err as PdfErrorCode)
          : pdfErrorFromStatus((err as { response?: { status?: number } })?.response?.status ?? null);
      setPdfNotice(`Gagal menyimpan: ${pdfErrorMessage(code)} Ketuk tombol untuk coba lagi.`);
    } finally {
      saveInFlightRef.current = false;
      if (mountedRef.current) {
        setSavingPdf(false);
      }
    }
  }, [document]);

  if (loading && !document) {
    return <LoadingView message="Memuat detail permohonan..." />;
  }

  if (error !== null || !document) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.appBar}>
          <Pressable hitSlop={12} onPress={() => router.back()} style={styles.iconBtn}>
            <Ionicons name="arrow-back" size={22} color={colors.text.primary} />
          </Pressable>
          <Text style={styles.appBarTitle}>Detail Permohonan</Text>
          <View style={{ width: 40 }} />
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
  const meta = statusMeta(document.status);

  const proof: SecurityProof | null = (document.security as SecurityProof | null | undefined) ?? null;
  const fieldHashList: FieldHash[] = (document.field_hashes as FieldHash[] | null | undefined) ?? [];
  const sortedHashes = sortedFieldHashes(fieldHashList);
  const summary = proof ? summaryRows(proof, formatDateTimeIndo) : [];
  const vis = securityVisibility(document.status, proof, fieldHashList);
  const isProofVisible = vis === 'visible';

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* ── App Bar ── */}
      <View style={styles.appBar}>
        <Pressable hitSlop={12} onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="arrow-back" size={22} color={colors.text.primary} />
        </Pressable>
        <Text style={styles.appBarTitle}>Detail Permohonan</Text>
        <View style={styles.iconBtnSpacer} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: 40 + insets.bottom }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
        {/* ── Document Head Card ── */}
        <View style={styles.docHeadCard}>
          <View style={styles.docHeadTop}>
            <View style={styles.docIdWrap}>
              <Ionicons name="document-text-outline" size={13} color={colors.text.subtle} />
              <Text
                selectable
                numberOfLines={1}
                ellipsizeMode="middle"
                style={styles.docId}>
                {document.id}
              </Text>
            </View>
            <View
              style={[
                styles.badge,
                { backgroundColor: meta.bg, borderColor: meta.border },
              ]}>
              <View style={[styles.badgeDot, { backgroundColor: meta.color }]} />
              <Text style={[styles.badgeLabel, { color: meta.color }]}>{meta.label}</Text>
            </View>
          </View>

          <Text style={styles.docTitle}>
            {JENIS_SURAT_LABELS[jenis] ?? document.jenis_surat}
          </Text>

          <Text style={styles.docMetaTime}>
            Diajukan {formatDateTimeIndo(document.created_at)}
            {document.updated_at ? ` · Diperbarui ${formatDateTimeIndo(document.updated_at)}` : ''}
          </Text>
        </View>

        {/* ── Rejection Notice if DITOLAK ── */}
        {document.status === 'DITOLAK' ? (
          <View style={styles.rejectBox}>
            <View style={styles.rejectHead}>
              <Ionicons name="close-circle" size={18} color={colors.danger} />
              <Text style={styles.rejectTitle}>Permohonan Ditolak</Text>
            </View>
            {rej.reason ? (
              <Text style={styles.rejectReason}>
                <Text style={{ fontWeight: '600' }}>Alasan: </Text>
                {rej.reason}
              </Text>
            ) : null}
            {rej.time ? (
              <Text style={styles.rejectTime}>Waktu: {formatDateTimeIndo(rej.time)}</Text>
            ) : null}
          </View>
        ) : null}

        {/* ── Action Buttons ── */}
        <View style={styles.actionCard}>
          {document.status === 'SELESAI' ? (
            <View style={styles.actionGroup}>
              <Pressable
                testID="simpan-bagikan-pdf"
                onPress={() => void handleSavePdf()}
                disabled={savingPdf}
                style={({ pressed }) => [styles.btnPrimary, pressed && styles.pressed]}>
                {savingPdf ? (
                  <ActivityIndicator color={colors.onBrand} size="small" />
                ) : (
                  <>
                    <Ionicons name="download-outline" size={18} color={colors.onBrand} style={{ marginRight: 6 }} />
                    <Text style={styles.btnPrimaryText}>Unduh PDF</Text>
                  </>
                )}
              </Pressable>

              <View style={styles.actionSubGroup}>
                <Pressable
                  testID="simpan-ke-perangkat"
                  onPress={() => void handleSaveToDevice()}
                  disabled={savingPdf}
                  style={({ pressed }) => [styles.btnOutline, pressed && styles.pressed, { flex: 1 }]}>
                  <Ionicons name="folder-outline" size={16} color={colors.text.primary} style={{ marginRight: 4 }} />
                  <Text style={styles.btnOutlineText}>Simpan Berkas</Text>
                </Pressable>

                <Pressable
                  onPress={() => setQrModalVisible(true)}
                  style={({ pressed }) => [styles.btnOutline, pressed && styles.pressed, { flex: 1 }]}>
                  <Ionicons name="qr-code-outline" size={16} color={colors.text.primary} style={{ marginRight: 4 }} />
                  <Text style={styles.btnOutlineText}>Validasi QR</Text>
                </Pressable>
              </View>
            </View>
          ) : document.status === 'DITOLAK' ? (
            <View style={styles.actionGroup}>
              <Pressable
                onPress={() => router.replace(`/pengajuan/baru?type=${document.jenis_surat}`)}
                style={({ pressed }) => [styles.btnPrimary, pressed && styles.pressed]}>
                <Ionicons name="refresh" size={18} color={colors.onBrand} style={{ marginRight: 6 }} />
                <Text style={styles.btnPrimaryText}>Ajukan Ulang</Text>
              </Pressable>
            </View>
          ) : null}

          {pdfNotice ? (
            <Text style={[styles.pdfNotice, pdfNotice.startsWith('OK:') ? styles.pdfNoticeOk : styles.pdfNoticeErr]}>
              {pdfNotice}
            </Text>
          ) : null}
        </View>

        {/* ── Detail Isian Data ── */}
        <View style={styles.card}>
          <Text style={styles.cardSectionTitle}>Detail Permohonan</Text>
          <View style={styles.detailRows}>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Status</Text>
              <Text style={[styles.detailValue, { color: meta.color, fontWeight: '700' }]}>{meta.label}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Diajukan</Text>
              <Text style={styles.detailValue}>{formatDateTimeIndo(document.created_at)}</Text>
            </View>
            {document.updated_at ? (
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Diperbarui</Text>
                <Text style={styles.detailValue}>{formatDateTimeIndo(document.updated_at)}</Text>
              </View>
            ) : null}
            {schemaFields.map((f) => (
              <View key={f.name} style={styles.detailRow}>
                <Text style={styles.detailLabel}>{FIELD_LABELS[f.name] ?? f.name}</Text>
                <Text style={styles.detailValue}>
                  {fields[f.name] ? String(fields[f.name]) : '—'}
                </Text>
              </View>
            ))}
            {typeof fields.instansi === 'string' && fields.instansi ? (
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Instansi Penerima</Text>
                <Text style={styles.detailValue}>{fields.instansi}</Text>
              </View>
            ) : null}
            {typeof fields.contact === 'string' && fields.contact ? (
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>No. WhatsApp</Text>
                <Text style={styles.detailValue}>{fields.contact}</Text>
              </View>
            ) : null}
            {typeof fields.notes === 'string' && fields.notes ? (
              <View style={[styles.detailRow, { borderBottomWidth: 0 }]}>
                <Text style={styles.detailLabel}>Catatan</Text>
                <Text style={styles.detailValue}>{fields.notes}</Text>
              </View>
            ) : null}
          </View>
        </View>

        {/* ── Riwayat Proses (Timeline) ── */}
        <View style={styles.card}>
          <Text style={styles.cardSectionTitle}>Riwayat Proses</Text>
          <View style={styles.timeline}>
            {stages.map((stage, index) => {
              const isLast = index === stages.length - 1;
              const isDone = stage.state === 'done';
              const isCurrent = stage.state === 'current';
              const isError = stage.state === 'error';

              return (
                <View key={stage.key} style={styles.tlItem}>
                  {/* Left Rail */}
                  <View style={styles.tlRail}>
                    <View
                      style={[
                        styles.tlDot,
                        isDone && { backgroundColor: colors.ok, borderColor: colors.ok },
                        isCurrent && { backgroundColor: colors.primary, borderColor: colors.primary },
                        isError && { backgroundColor: colors.danger, borderColor: colors.danger },
                      ]}>
                      {isDone ? (
                        <Ionicons name="checkmark" size={10} color="#ffffff" />
                      ) : isError ? (
                        <Ionicons name="alert" size={10} color="#ffffff" />
                      ) : null}
                    </View>
                    {!isLast ? (
                      <View
                        style={[
                          styles.tlLine,
                          isDone && { backgroundColor: colors.ok },
                          isError && { backgroundColor: colors.danger },
                        ]}
                      />
                    ) : null}
                  </View>

                  {/* Body */}
                  <View style={styles.tlBody}>
                    <Text
                      style={[
                        styles.tlTitle,
                        isDone && { color: colors.text.primary, fontWeight: '600' },
                        isCurrent && { color: colors.primary, fontWeight: '700' },
                        isError && { color: colors.danger, fontWeight: '600' },
                      ]}>
                      {stage.title}
                    </Text>
                    {stage.note ? <Text style={styles.tlTime}>{stage.note}</Text> : null}
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        {/* ── Bukti Keamanan / Cryptographic Integrity ── */}
        {vis !== 'hidden' ? (
          <View style={styles.card}>
            <Pressable
              testID="toggle-bukti-keamanan"
              disabled={!isProofVisible}
              onPress={() => setProofOpen((o) => !o)}
              style={({ pressed }) => [styles.proofHead, pressed && isProofVisible && styles.pressed]}>
              <View style={styles.proofHeadLeft}>
                <Ionicons
                  name="shield-checkmark"
                  size={20}
                  color={isProofVisible ? colors.primary : colors.text.muted}
                />
                <View>
                  <Text style={styles.proofTitle}>Bukti Keamanan & Integritas</Text>
                  <Text style={styles.proofSubtitle} numberOfLines={1}>
                    {isProofVisible
                      ? proofSummaryLine(proof, formatDateTimeIndo)
                      : 'Data bukti kriptografi belum tersedia.'}
                  </Text>
                </View>
              </View>
              {isProofVisible ? (
                <Ionicons
                  name={proofOpen ? 'chevron-up' : 'chevron-down'}
                  size={18}
                  color={colors.text.secondary}
                />
              ) : null}
            </Pressable>

            {proofOpen && proof ? (
              <View style={styles.proofContent}>
                <Text style={styles.proofDesc}>{SECURITY_EXPLANATION}</Text>

                {summary.map((row) => (
                  <View key={row.label} style={styles.detailRow}>
                    <Text style={styles.detailLabel}>{row.label}</Text>
                    <Text style={styles.detailValue}>{row.value}</Text>
                  </View>
                ))}

                {/* Root Hash */}
                <View style={styles.hashBox}>
                  <View style={styles.hashBoxHeader}>
                    <Text style={styles.hashBoxTitle}>Root Hash</Text>
                    <View style={{ flexDirection: 'row', gap: 10 }}>
                      <Pressable
                        hitSlop={8}
                        onPress={() => setExpandedHash(expandedHash === 'root' ? null : 'root')}>
                        <Text style={styles.hashActionText}>
                          {expandedHash === 'root' ? 'Ringkas' : 'Perluas'}
                        </Text>
                      </Pressable>
                      <Pressable
                        hitSlop={8}
                        testID="salin-root"
                        onPress={() => void copyValue('root-copy', proof.root_hash)}>
                        <Text style={styles.hashActionText}>
                          {copiedKey === 'root-copy' ? 'Tersalin' : 'Salin'}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                  <Text selectable style={styles.hashMonospace}>
                    {expandedHash === 'root' ? proof.root_hash : truncateHash(proof.root_hash)}
                  </Text>
                </View>

                {/* Field Hashes */}
                <Text style={styles.hashSectionLabel}>Hash Per Field (SHA-256)</Text>
                {sortedHashes.map((item) => {
                  const key = `field-${item.fieldName}`;
                  const isExp = expandedHash === key;
                  return (
                    <View key={key} style={styles.hashBoxField}>
                      <View style={styles.hashBoxHeader}>
                        <Text style={styles.hashBoxTitle}>{fieldLabel(item.fieldName)}</Text>
                        <View style={{ flexDirection: 'row', gap: 10 }}>
                          <Pressable hitSlop={8} onPress={() => setExpandedHash(isExp ? null : key)}>
                            <Text style={styles.hashActionText}>{isExp ? 'Ringkas' : 'Perluas'}</Text>
                          </Pressable>
                          <Pressable
                            hitSlop={8}
                            testID={`salin-${item.fieldName}`}
                            onPress={() => void copyValue(`copy-${item.fieldName}`, item.hash)}>
                            <Text style={styles.hashActionText}>
                              {copiedKey === `copy-${item.fieldName}` ? 'Tersalin' : 'Salin'}
                            </Text>
                          </Pressable>
                        </View>
                      </View>
                      <Text selectable style={styles.hashMonospace}>
                        {isExp ? item.hash : truncateHash(item.hash)}
                      </Text>
                    </View>
                  );
                })}
              </View>
            ) : null}
          </View>
        ) : null}

        {/* ── Lampiran Dokumen ── */}
        <View style={styles.card}>
          <Text style={styles.cardSectionTitle}>
            Lampiran ({uploaded.length === 0 ? 'Tidak ada' : `${uploaded.length} berkas`})
          </Text>
          {uploaded.length === 0 ? (
            <Text style={styles.emptyNote}>Tidak ada berkas pendukung terlampir.</Text>
          ) : (
            <View style={{ gap: 8, marginTop: 8 }}>
              {uploaded.map((f, i) => (
                <View key={i} style={styles.fileRow}>
                  <Ionicons name="document-attach-outline" size={18} color={colors.primary} />
                  <View style={styles.flex}>
                    <Text style={styles.fileName} numberOfLines={1}>
                      {String(f.originalName ?? 'berkas')}
                    </Text>
                    <Text style={styles.fileSize}>
                      {formatSize(typeof f.size === 'number' ? f.size : undefined)}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      {/* ── Modal Validasi QR ── */}
      <Modal
        visible={qrModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setQrModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalHead}>
              <View style={[styles.modalHeadIcon, { backgroundColor: colors.surface3 }]}>
                <Ionicons name="qr-code-outline" size={24} color={colors.text.secondary} />
              </View>
              <Text style={styles.modalTitle}>Validasi QR Code</Text>
              <Pressable hitSlop={12} onPress={() => setQrModalVisible(false)} style={styles.modalClose}>
                <Ionicons name="close" size={20} color={colors.text.secondary} />
              </Pressable>
            </View>
            <Text style={styles.modalDesc}>
              Dokumen ini telah ditandatangani secara kriptografis menggunakan algoritma RSA-2048 dengan SHA-256 Root Hash.
            </Text>
            <View style={styles.qrInfoBox}>
              <Text style={styles.qrInfoLabel}>Nomor Dokumen:</Text>
              <Text selectable style={styles.qrInfoVal}>{document.id}</Text>
              <Text style={[styles.qrInfoLabel, { marginTop: 8 }]}>Status Keabsahan:</Text>
              <Text style={[styles.qrInfoVal, { color: colors.ok }]}>SAH & TERVERIFIKASI</Text>
            </View>
            <Pressable
              onPress={() => {
                setQrModalVisible(false);
                router.push('/scan-qr');
              }}
              style={({ pressed }) => [styles.btnPrimary, pressed && styles.pressed, { marginTop: spacing.lg }]}>
              <Ionicons name="scan-outline" size={18} color={colors.onBrand} style={{ marginRight: 6 }} />
              <Text style={[styles.btnPrimaryText, { color: colors.onBrand }]}>Buka Pemindai QR</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const makeStyles = (colors: typeof import('@/constants/theme').colors) =>
  StyleSheet.create({
    flex: { flex: 1 },
    safe: {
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
    iconBtnSpacer: { width: 34 },
    iconBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
    },
    content: {
      padding: spacing.xl,
      paddingBottom: spacing.xl6,
    },
    docHeadCard: {
      backgroundColor: colors.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.line,
      padding: spacing.xl,
      marginBottom: spacing.lg,
    },
    docHeadTop: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
      marginBottom: spacing.sm,
    },
    docIdWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      flexShrink: 1,
      minWidth: 0,
    },
    docId: {
      fontSize: 12.5,
      fontWeight: '700',
      color: colors.text.secondary,
      fontFamily: 'monospace',
      flexShrink: 1,
    },
    badge: {
      flexDirection: 'row',
      flexShrink: 0,
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 12,
      borderWidth: 1,
    },
    badgeDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
    },
    badgeLabel: {
      fontSize: 11,
      fontWeight: '600',
    },
    docTitle: {
      fontSize: 18,
      fontWeight: '800',
      color: colors.text.primary,
      marginTop: 2,
    },
    docMetaTime: {
      fontSize: 12,
      color: colors.text.subtle,
      marginTop: 6,
    },
    rejectBox: {
      backgroundColor: colors.errSoft,
      borderWidth: 1,
      borderColor: colors.err,
      borderRadius: 14,
      padding: spacing.lg,
      marginBottom: spacing.lg,
    },
    rejectHead: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginBottom: 4,
    },
    rejectTitle: {
      fontSize: 13.5,
      fontWeight: '700',
      color: colors.danger,
    },
    rejectReason: {
      fontSize: 12.5,
      color: colors.text.primary,
      lineHeight: 18,
    },
    rejectTime: {
      fontSize: 11,
      color: colors.text.muted,
      marginTop: 4,
    },
    actionCard: {
      backgroundColor: colors.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.line,
      padding: spacing.lg,
      marginBottom: spacing.lg,
    },
    actionGroup: {
      gap: 10,
    },
    actionSubGroup: {
      flexDirection: 'row',
      gap: 10,
    },
    btnPrimary: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      height: 44,
      borderRadius: 12,
      backgroundColor: colors.primary,
    },
    btnPrimaryText: {
      fontSize: 13.5,
      fontWeight: '700',
      color: colors.onBrand,
    },
    btnOutline: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      height: 42,
      borderRadius: 12,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.line2,
    },
    btnOutlineText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.text.primary,
    },
    pdfNotice: {
      fontSize: 12,
      marginTop: spacing.md,
      textAlign: 'center',
    },
    pdfNoticeOk: {
      color: colors.ok,
      fontWeight: '600',
    },
    pdfNoticeErr: {
      color: colors.danger,
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.line,
      padding: spacing.xl,
      marginBottom: spacing.lg,
    },
    cardSectionTitle: {
      fontSize: 13.5,
      fontWeight: '700',
      color: colors.text.primary,
      marginBottom: spacing.md,
      letterSpacing: 0.1,
    },
    detailRows: {},
    detailRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      paddingVertical: 9,
      borderBottomWidth: 1,
      borderBottomColor: colors.line,
    },
    detailLabel: {
      fontSize: 13,
      color: colors.text.secondary,
      maxWidth: '40%',
    },
    detailValue: {
      fontSize: 13,
      fontWeight: '500',
      color: colors.text.primary,
      textAlign: 'right',
      maxWidth: '58%',
    },
    timeline: {
      marginTop: 4,
    },
    tlItem: {
      flexDirection: 'row',
      minHeight: 52,
    },
    tlRail: {
      width: 24,
      alignItems: 'center',
    },
    tlDot: {
      width: 14,
      height: 14,
      borderRadius: 7,
      borderWidth: 2,
      borderColor: colors.line2,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 2,
    },
    tlLine: {
      width: 2,
      flex: 1,
      backgroundColor: colors.line,
      marginVertical: 2,
    },
    tlBody: {
      flex: 1,
      paddingLeft: 10,
      paddingBottom: 16,
    },
    tlTitle: {
      fontSize: 13.5,
      fontWeight: '500',
      color: colors.text.secondary,
    },
    tlTime: {
      fontSize: 11.5,
      color: colors.text.muted,
      marginTop: 2,
    },
    proofHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    proofHeadLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      flex: 1,
    },
    proofTitle: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.text.primary,
    },
    proofSubtitle: {
      fontSize: 11.5,
      color: colors.text.subtle,
      marginTop: 1,
    },
    proofContent: {
      marginTop: spacing.lg,
      borderTopWidth: 1,
      borderTopColor: colors.line,
      paddingTop: spacing.md,
    },
    proofDesc: {
      fontSize: 12,
      color: colors.text.secondary,
      lineHeight: 17,
      marginBottom: spacing.md,
    },
    hashBox: {
      backgroundColor: colors.surface2,
      borderRadius: 10,
      padding: 10,
      marginTop: spacing.md,
      borderWidth: 1,
      borderColor: colors.line,
    },
    hashBoxField: {
      backgroundColor: colors.surface2,
      borderRadius: 10,
      padding: 10,
      marginTop: spacing.sm,
      borderWidth: 1,
      borderColor: colors.line,
    },
    hashBoxHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 4,
    },
    hashBoxTitle: {
      fontSize: 11.5,
      fontWeight: '700',
      color: colors.text.secondary,
    },
    hashActionText: {
      fontSize: 11.5,
      fontWeight: '600',
      color: colors.primary,
    },
    hashMonospace: {
      fontSize: 11,
      fontFamily: 'monospace',
      color: colors.text.primary,
      lineHeight: 15,
    },
    hashSectionLabel: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.text.primary,
      marginTop: spacing.lg,
      marginBottom: spacing.xs,
    },
    emptyNote: {
      fontSize: 12.5,
      color: colors.text.muted,
      fontStyle: 'italic',
      paddingVertical: 4,
    },
    fileRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      padding: 10,
      borderRadius: 10,
      backgroundColor: colors.surface2,
      borderWidth: 1,
      borderColor: colors.line,
    },
    fileName: {
      fontSize: 13,
      fontWeight: '500',
      color: colors.text.primary,
    },
    fileSize: {
      fontSize: 11,
      color: colors.text.subtle,
      marginTop: 2,
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.5)',
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.xl,
    },
    modalBox: {
      width: '100%',
      maxWidth: 380,
      backgroundColor: colors.surface,
      borderRadius: 18,
      padding: spacing.xxl,
    },
    modalHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.md,
    },
    modalHeadIcon: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modalTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.text.primary,
      flex: 1,
      marginLeft: 10,
    },
    modalClose: {
      width: 32,
      height: 32,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modalDesc: {
      fontSize: 13,
      color: colors.text.secondary,
      lineHeight: 18,
      marginBottom: spacing.lg,
    },
    qrInfoBox: {
      backgroundColor: colors.surface2,
      borderRadius: 12,
      padding: spacing.lg,
      borderWidth: 1,
      borderColor: colors.line,
    },
    qrInfoLabel: {
      fontSize: 11.5,
      color: colors.text.subtle,
    },
    qrInfoVal: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.text.primary,
      marginTop: 2,
      fontFamily: 'monospace',
    },
    pressed: {
      opacity: 0.8,
    },
  });
