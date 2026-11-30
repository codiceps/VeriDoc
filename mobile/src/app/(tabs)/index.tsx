import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/AuthContext';
import { AppBar } from '@/components/AppBar';
import { JENIS_SURAT_LABELS } from '@/constants/applicationForm';
import { fonts, radius, spacing } from '@/constants/theme';
import { useMyDocuments } from '@/data/myDocumentsStore';
import { useTheme } from '@/theme/ThemeProvider';
import { formatDateIndo, relativeTimeIndo, statusMeta } from '@/utils/documentStatus';
import { deriveHomeListState } from '@/utils/homeListState';

function greetingFor(hour: number): string {
  if (hour < 11) return 'Selamat pagi';
  if (hour < 15) return 'Selamat siang';
  if (hour < 18) return 'Selamat sore';
  return 'Selamat malam';
}

export default function BerandaScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const styles = makeStyles(colors);
  const insets = useSafeAreaInsets();
  const bottomPad = 100 + insets.bottom;

  const { documents, hasLoaded, loading, error, refreshing, refresh, ensureFresh } = useMyDocuments();

  const [currentTime, setCurrentTime] = useState(new Date());

  // Modals state
  const [activeModal, setActiveModal] = useState<'panduan' | 'tnc' | null>(null);

  // Live clock
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  // Fokus layar: muat hanya bila data belum ada / lebih tua dari TTL (60 detik).
  // Tambahan 13.10: bila hasil muat dibuang oleh clear() (sesi berakhir) maka
  // store kembali idle; muat ulang SEKALI (maks 2 percobaan), dan TIDAK pernah
  // mencoba ulang saat error agar tidak jadi loop.
  const idleRetriesRef = useRef(0);
  useFocusEffect(
    useCallback(() => {
      if (hasLoaded) {
        idleRetriesRef.current = 0;
        ensureFresh();
        return;
      }
      if (!loading && !error && idleRetriesRef.current < 2) {
        idleRetriesRef.current += 1;
        ensureFresh();
        return;
      }
      ensureFresh();
    }, [ensureFresh, hasLoaded, loading, error])
  );

  const listState = deriveHomeListState({
    hasLoaded,
    loading,
    error,
    count: documents.length,
  });
  const showStatValues = hasLoaded;

  // Statistics
  const stats = useMemo(() => {
    const all = documents.length;
    let wait = 0;
    let process = 0;
    let done = 0;
    let reject = 0;

    for (const d of documents) {
      if (d.status === 'PENDING_VERIFIKASI') wait++;
      else if (d.status === 'PENDING_TTD') process++;
      else if (d.status === 'SELESAI') done++;
      else if (d.status === 'DITOLAK') reject++;
    }

    return { all, wait: wait + process, done, reject };
  }, [documents]);

  const formattedDate = useMemo(
    () =>
      currentTime.toLocaleDateString('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'short',
      }),
    [currentTime],
  );

  const recentDocuments = useMemo(() => documents.slice(0, 2), [documents]);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <AppBar title="VeriDoc" />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: bottomPad }]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void refresh()}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }>
        {/* ═══ 1. GREETING ═══ */}
        <View style={styles.greetingSection}>
          <Text style={[styles.greetingTitle, { color: colors.text.primary }]}>
            {greetingFor(currentTime.getHours())},{' '}
            <Text style={{ fontFamily: fonts.extrabold, color: colors.primary }}>{user?.name || 'Mahasiswa Test'}</Text>
          </Text>
          <View style={styles.greetingSubRow}>
            <Text style={[styles.greetingDate, { color: colors.text.secondary }]}>{formattedDate}</Text>
          </View>
        </View>

        {/* ═══ 2. STATS GRID (2x2 Matcha, ikon satu warna netral) ═══ */}
        <View style={styles.statsGrid}>
          <View style={styles.statsRow}>
            {/* Total */}
            <Pressable
              onPress={() => router.push('/pengajuan' as never)}
              style={({ pressed }) => [
                styles.statCard,
                { backgroundColor: colors.surface, borderColor: colors.line },
                pressed && styles.pressed,
              ]}>
              <View style={[styles.statIconBox, { backgroundColor: colors.surface3 }]}>
                <Ionicons name="document-text-outline" size={18} color={colors.text.secondary} />
              </View>
              <Text style={[styles.statNumber, { color: colors.text.primary }]}>{showStatValues ? stats.all : '–'}</Text>
              <Text style={[styles.statLabel, { color: colors.text.subtle }]}>Total</Text>
            </Pressable>

            {/* Menunggu */}
            <Pressable
              onPress={() => router.push('/pengajuan' as never)}
              style={({ pressed }) => [
                styles.statCard,
                { backgroundColor: colors.surface, borderColor: colors.line },
                pressed && styles.pressed,
              ]}>
              <View style={[styles.statIconBox, { backgroundColor: colors.surface3 }]}>
                <Ionicons name="time-outline" size={18} color={colors.text.secondary} />
              </View>
              <Text style={[styles.statNumber, { color: colors.text.primary }]}>{showStatValues ? stats.wait : '–'}</Text>
              <Text style={[styles.statLabel, { color: colors.text.subtle }]}>Menunggu</Text>
            </Pressable>
          </View>

          <View style={styles.statsRow}>
            {/* Selesai */}
            <Pressable
              onPress={() => router.push('/pengajuan' as never)}
              style={({ pressed }) => [
                styles.statCard,
                { backgroundColor: colors.surface, borderColor: colors.line },
                pressed && styles.pressed,
              ]}>
              <View style={[styles.statIconBox, { backgroundColor: colors.surface3 }]}>
                <Ionicons name="checkmark-circle-outline" size={18} color={colors.text.secondary} />
              </View>
              <Text style={[styles.statNumber, { color: colors.text.primary }]}>{showStatValues ? stats.done : '–'}</Text>
              <Text style={[styles.statLabel, { color: colors.text.subtle }]}>Selesai</Text>
            </Pressable>

            {/* Ditolak */}
            <Pressable
              onPress={() => router.push('/pengajuan' as never)}
              style={({ pressed }) => [
                styles.statCard,
                { backgroundColor: colors.surface, borderColor: colors.line },
                pressed && styles.pressed,
              ]}>
              <View style={[styles.statIconBox, { backgroundColor: colors.surface3 }]}>
                <Ionicons name="close-circle-outline" size={18} color={colors.text.secondary} />
              </View>
              <Text style={[styles.statNumber, { color: colors.text.primary }]}>{showStatValues ? stats.reject : '–'}</Text>
              <Text style={[styles.statLabel, { color: colors.text.subtle }]}>Ditolak</Text>
            </Pressable>
          </View>
        </View>

        {/* ═══ 3. TINDAKAN CEPAT (ikon satu warna netral) ═══ */}
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionTitle, { color: colors.text.subtle }]}>TINDAKAN CEPAT</Text>
        </View>

        <View style={[styles.actionsCard, { backgroundColor: colors.surface, borderColor: colors.line }]}>
          {/* Surat Aktif Kuliah */}
          <Pressable
            onPress={() =>
              router.push({ pathname: '/pengajuan/baru', params: { type: 'surat_aktif_kuliah' } } as never)
            }
            style={({ pressed }) => [
              styles.actionItem,
              pressed && { backgroundColor: colors.surface2 },
            ]}>
            <View style={[styles.actionIconBox, { backgroundColor: colors.surface3 }]}>
              <Ionicons name="document-text-outline" size={20} color={colors.text.secondary} />
            </View>
            <View style={styles.actionBody}>
              <Text style={[styles.actionTitle, { color: colors.text.primary }]}>Surat Aktif Kuliah</Text>
              <Text style={[styles.actionDesc, { color: colors.text.subtle }]}>
                Untuk beasiswa, bank, atau instansi
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.text.subtle} />
          </Pressable>

          <View style={[styles.actionDivider, { backgroundColor: colors.line }]} />

          {/* Surat Keterangan Lulus */}
          <Pressable
            onPress={() =>
              router.push({ pathname: '/pengajuan/baru', params: { type: 'skl' } } as never)
            }
            style={({ pressed }) => [
              styles.actionItem,
              pressed && { backgroundColor: colors.surface2 },
            ]}>
            <View style={[styles.actionIconBox, { backgroundColor: colors.surface3 }]}>
              <Ionicons name="school-outline" size={20} color={colors.text.secondary} />
            </View>
            <View style={styles.actionBody}>
              <Text style={[styles.actionTitle, { color: colors.text.primary }]}>Surat Keterangan Lulus</Text>
              <Text style={[styles.actionDesc, { color: colors.text.subtle }]}>
                SKL sementara untuk melamar kerja
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.text.subtle} />
          </Pressable>

          <View style={[styles.actionDivider, { backgroundColor: colors.line }]} />

          {/* Lacak & Unduh Dokumen */}
          <Pressable
            onPress={() => router.push('/pengajuan' as never)}
            style={({ pressed }) => [
              styles.actionItem,
              pressed && { backgroundColor: colors.surface2 },
            ]}>
            <View style={[styles.actionIconBox, { backgroundColor: colors.surface3 }]}>
              <Ionicons name="download-outline" size={20} color={colors.text.secondary} />
            </View>
            <View style={styles.actionBody}>
              <Text style={[styles.actionTitle, { color: colors.text.primary }]}>Lacak & Unduh Dokumen</Text>
              <Text style={[styles.actionDesc, { color: colors.text.subtle }]}>
                Cek status dan unduh PDF terbit
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.text.subtle} />
          </Pressable>

          <View style={[styles.actionDivider, { backgroundColor: colors.line }]} />

          {/* Pindai QR Verifikasi */}
          <Pressable
            testID="buka-scan-qr"
            onPress={() => router.push('/scan-qr' as never)}
            style={({ pressed }) => [
              styles.actionItem,
              pressed && { backgroundColor: colors.surface2 },
            ]}>
            <View style={[styles.actionIconBox, { backgroundColor: colors.surface3 }]}>
              <Ionicons name="qr-code-outline" size={20} color={colors.text.secondary} />
            </View>
            <View style={styles.actionBody}>
              <Text style={[styles.actionTitle, { color: colors.text.primary }]}>Pindai QR Verifikasi</Text>
              <Text style={[styles.actionDesc, { color: colors.text.subtle }]}>
                Validasi keaslian dokumen digital resmi
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.text.subtle} />
          </Pressable>
        </View>

        {/* ═══ 4. PERMOHONAN TERBARU ═══ */}
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionTitle, { color: colors.text.subtle }]}>PERMOHONAN TERBARU</Text>
          <Pressable
            testID="lihat-semua-pengajuan"
            hitSlop={8}
            onPress={() => router.push('/pengajuan' as never)}
            style={styles.seeAllBtn}>
            <Text style={[styles.seeAllText, { color: colors.primary }]}>Lihat semua</Text>
            <Ionicons name="chevron-forward" size={13} color={colors.primary} />
          </Pressable>
        </View>

        {listState === 'loading' ? (
          <View style={styles.recentList}>
            {[0, 1].map((i) => (
              <View
                key={`ph-${i}`}
                style={[
                  styles.recentCard,
                  styles.placeholderCard,
                  { backgroundColor: colors.surface, borderColor: colors.line },
                ]}>
                <View
                  style={[styles.placeholderBar, styles.placeholderBarTitle, { backgroundColor: colors.surface3 }]}
                />
                <View
                  style={[styles.placeholderBar, styles.placeholderBarMeta, { backgroundColor: colors.surface2 }]}
                />
              </View>
            ))}
          </View>
        ) : listState === 'error' ? (
          <View
            style={[
              styles.emptyRecentCard,
              { backgroundColor: colors.errSoft, borderColor: colors.err },
            ]}>
            <Ionicons name="cloud-offline-outline" size={24} color={colors.err} />
            <Text style={[styles.emptyTitle, { color: colors.text.primary }]}>Gagal memuat</Text>
            <Text style={[styles.emptyDesc, { color: colors.text.secondary }]}>{error}</Text>
            <Pressable
              onPress={() => void refresh()}
              testID="beranda-coba-lagi"
              style={({ pressed }) => [
                styles.emptyActionBtn,
                { backgroundColor: colors.primary },
                pressed && styles.pressed,
              ]}>
              <Text style={styles.emptyActionLabel}>Coba lagi</Text>
            </Pressable>
          </View>
        ) : listState === 'empty' ? (
          <View style={[styles.emptyRecentCard, { backgroundColor: colors.surface, borderColor: colors.line }]}>
            <View style={[styles.emptyIconCircle, { backgroundColor: colors.surface2 }]}>
              <Ionicons name="document-text-outline" size={26} color={colors.text.subtle} />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.text.primary }]}>Belum ada permohonan</Text>
            <Text style={[styles.emptyDesc, { color: colors.text.secondary }]}>
              Mulai dengan mengajukan surat pertama Anda.
            </Text>
            <Pressable
              onPress={() => router.push('/pengajuan/baru' as never)}
              style={({ pressed }) => [
                styles.emptyActionBtn,
                { backgroundColor: colors.primary },
                pressed && styles.pressed,
              ]}>
              <Ionicons name="add" size={16} color={colors.onBrand} />
              <Text style={[styles.emptyActionLabel, { color: colors.onBrand }]}>Ajukan Sekarang</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.recentList}>
            {recentDocuments.map((item) => {
              const meta = statusMeta(item.status);
              const title = JENIS_SURAT_LABELS[item.jenis_surat as keyof typeof JENIS_SURAT_LABELS] || item.jenis_surat;
              return (
                <Pressable
                  key={item.id}
                  onPress={() => router.push(`/pengajuan/${item.id}` as never)}
                  style={({ pressed }) => [
                    styles.recentCard,
                    { backgroundColor: colors.surface, borderColor: colors.line },
                    pressed && styles.pressed,
                  ]}>
                  <View style={styles.recentTop}>
                    <Text style={[styles.recentId, { color: colors.text.secondary }]}>
                      {item.id.length > 14 ? `${item.id.slice(0, 10)}...` : item.id}
                    </Text>
                    <View style={[styles.badge, { backgroundColor: meta.bg, borderColor: meta.border }]}>
                      <View style={[styles.badgeDot, { backgroundColor: meta.color }]} />
                      <Text style={[styles.badgeLabel, { color: meta.color }]}>{meta.label}</Text>
                    </View>
                  </View>

                  <Text style={[styles.recentTitle, { color: colors.text.primary }]} numberOfLines={1}>
                    {title}
                  </Text>

                  <View style={styles.recentMeta}>
                    <Ionicons name="time-outline" size={12} color={colors.text.subtle} />
                    <Text style={[styles.metaText, { color: colors.text.subtle }]}>
                      {formatDateIndo(item.created_at)}
                    </Text>
                    <Text style={[styles.dotSep, { color: colors.text.subtle }]}>•</Text>
                    <Text style={[styles.metaText, { color: colors.text.secondary }]}>
                      {relativeTimeIndo(item.updated_at || item.created_at)}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}

        {/* ═══ 7. BUTUH BANTUAN ═══ */}
        <View style={[styles.infoCard, { backgroundColor: colors.surface, borderColor: colors.line }]}>
          <Text style={[styles.infoCardTitle, { color: colors.text.primary, marginBottom: spacing.sm }]}>
            Butuh Bantuan?
          </Text>

          <View style={styles.helpList}>
            <Pressable
              onPress={() => setActiveModal('panduan')}
              style={({ pressed }) => [styles.helpRow, pressed && styles.pressed]}>
              <Ionicons name="help-circle-outline" size={18} color={colors.text.secondary} />
              <Text style={[styles.helpLabel, { color: colors.text.primary }]}>Panduan pengajuan surat</Text>
              <Ionicons name="chevron-forward" size={14} color={colors.text.subtle} />
            </Pressable>

            <Pressable
              onPress={() => setActiveModal('tnc')}
              style={({ pressed }) => [styles.helpRow, pressed && styles.pressed]}>
              <Ionicons name="document-text-outline" size={18} color={colors.text.secondary} />
              <Text style={[styles.helpLabel, { color: colors.text.primary }]}>Syarat & ketentuan</Text>
              <Ionicons name="chevron-forward" size={14} color={colors.text.subtle} />
            </Pressable>
          </View>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* ═══ MODALS ═══ */}
      <Modal
        visible={activeModal !== null}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setActiveModal(null)}>
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalContent,
              {
                backgroundColor: colors.surface,
                paddingBottom: Math.max(insets.bottom, 24) + spacing.xl,
              },
            ]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalHeading, { color: colors.text.primary }]}>
                {activeModal === 'panduan' && 'Panduan Pengajuan'}
                {activeModal === 'tnc' && 'Syarat & Ketentuan'}
              </Text>
              <Pressable hitSlop={8} onPress={() => setActiveModal(null)} style={styles.modalCloseBtn}>
                <Ionicons name="close" size={20} color={colors.text.secondary} />
              </Pressable>
            </View>

            <ScrollView contentContainerStyle={styles.modalBody}>
              {activeModal === 'panduan' && (
                <View style={styles.modalSection}>
                  <Text style={[styles.modalStepTitle, { color: colors.text.primary }]}>1. Pilih Jenis Surat</Text>
                  <Text style={[styles.modalStepDesc, { color: colors.text.secondary }]}>
                    Pilih antara Surat Keterangan Aktif Kuliah atau Surat Keterangan Lulus (SKL).
                  </Text>

                  <Text style={[styles.modalStepTitle, { color: colors.text.primary }]}>2. Isi Keperluan & Tujuan</Text>
                  <Text style={[styles.modalStepDesc, { color: colors.text.secondary }]}>
                    Tuliskan instansi tujuan dan keperluan secara jelas.
                  </Text>

                  <Text style={[styles.modalStepTitle, { color: colors.text.primary }]}>3. Verifikasi & TTD Digital</Text>
                  <Text style={[styles.modalStepDesc, { color: colors.text.secondary }]}>
                    BAAK memverifikasi keabsahan data, lalu pejabat berwenang menandatangani secara digital dengan RSA-2048.
                  </Text>

                  <Text style={[styles.modalStepTitle, { color: colors.text.primary }]}>4. Unduh & Validasi QR</Text>
                  <Text style={[styles.modalStepDesc, { color: colors.text.secondary }]}>
                    Dokumen PDF terbit terlindungi Root Hash SHA-256 dan dapat divalidasi keasliannya via pemindaian QR Code.
                  </Text>
                </View>
              )}

              {activeModal === 'tnc' && (
                <View style={styles.modalSection}>
                  <Text style={[styles.modalStepDesc, { color: colors.text.secondary }]}>
                    1. Pengajuan surat hanya dapat dilakukan oleh mahasiswa berstatus aktif di pangkalan data PDDIKTI.
                  </Text>
                  <Text style={[styles.modalStepDesc, { color: colors.text.secondary, marginTop: 8 }]}>
                    2. Seluruh data yang diisikan harus sesuai dengan fakta akademik sesungguhnya.
                  </Text>
                  <Text style={[styles.modalStepDesc, { color: colors.text.secondary, marginTop: 8 }]}>
                    3. Pemalsuan data atau pengubahan isi surat digital melanggar hukum dan membatalkan keabsahan kriptografis dokumen.
                  </Text>
                  <Text style={[styles.modalStepDesc, { color: colors.text.secondary, marginTop: 8 }]}>
                    4. Keaslian dokumen dapat diverifikasi secara publik oleh pihak manapun melalui QR Code resmi.
                  </Text>
                </View>
              )}
            </ScrollView>

            <Pressable
              onPress={() => setActiveModal(null)}
              style={({ pressed }) => [
                styles.modalActionBtn,
                { backgroundColor: colors.primary },
                pressed && styles.pressed,
              ]}>
              <Text style={styles.modalActionLabel}>Saya Mengerti</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const makeStyles = (colors: typeof import('@/constants/theme').colors) =>
  StyleSheet.create({
    safe: { flex: 1 },
    content: {
      paddingHorizontal: spacing.xl,
      paddingTop: spacing.lg,
      paddingBottom: 100,
    },
    greetingSection: {
      marginBottom: spacing.xl,
    },
    greetingTitle: {
      fontSize: 21,
      lineHeight: 29,
      fontFamily: fonts.semibold,
      marginBottom: 6,
      includeFontPadding: false,
    },
    greetingSubRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    greetingDate: {
      fontSize: 12.5,
      lineHeight: 18,
      fontFamily: fonts.medium,
      includeFontPadding: false,
    },
    statsGrid: {
      gap: 10,
      marginBottom: spacing.xxl,
    },
    statsRow: {
      flexDirection: 'row',
      gap: 10,
    },
    statCard: {
      flex: 1,
      padding: 14,
      borderRadius: 16,
      borderWidth: 1,
      alignItems: 'flex-start',
    },
    statIconBox: {
      width: 34,
      height: 34,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 10,
    },
    statNumber: {
      fontSize: 24,
      fontFamily: fonts.bold,
      lineHeight: 30,
      includeFontPadding: false,
    },
    statLabel: {
      fontSize: 12,
      lineHeight: 17,
      fontFamily: fonts.medium,
      marginTop: 4,
      includeFontPadding: false,
    },
    sectionHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.md,
    },
    sectionTitle: {
      fontSize: 12,
      fontFamily: fonts.bold,
      letterSpacing: 0.6,
    },
    seeAllBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 2,
    },
    seeAllText: {
      fontSize: 12.5,
      fontWeight: '600',
    },
    actionsCard: {
      borderRadius: 18,
      borderWidth: 1,
      overflow: 'hidden',
      marginBottom: spacing.xxl,
    },
    actionItem: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 14,
      paddingHorizontal: 16,
      gap: 14,
      minHeight: 64,
    },
    actionDivider: {
      height: 1,
    },
    actionIconBox: {
      width: 40,
      height: 40,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    actionBody: {
      flex: 1,
    },
    actionTitle: {
      fontSize: 14,
      fontFamily: fonts.bold,
      marginBottom: 2,
    },
    actionDesc: {
      fontSize: 12,
      fontFamily: fonts.regular,
    },
    recentList: {
      gap: spacing.sm,
      marginBottom: spacing.xxl,
    },
    recentCard: {
      padding: spacing.lg,
      borderRadius: 16,
      borderWidth: 1,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 4,
      elevation: 1,
    },
    // Placeholder statis saat data pertama belum selesai dimuat (13.10).
    // Tanpa animasi/pustaka baru; hanya blok abu-abu.
    placeholderCard: { minHeight: 74, justifyContent: 'center', gap: spacing.md },
    placeholderBar: { height: 12, borderRadius: 6 },
    placeholderBarTitle: { width: '62%', height: 14 },
    placeholderBarMeta: { width: '38%' },
    recentTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.xs,
    },
    recentId: {
      fontSize: 11,
      fontFamily: 'monospace',
      fontWeight: '600',
    },
    badge: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 2,
      paddingHorizontal: 8,
      borderRadius: 12,
      borderWidth: 1,
      gap: 4,
    },
    badgeDot: { width: 5, height: 5, borderRadius: 2.5 },
    badgeLabel: { fontSize: 11, fontWeight: '700' },
    recentTitle: {
      fontSize: 15,
      fontWeight: '700',
      marginBottom: spacing.xs,
    },
    recentMeta: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    metaText: { fontSize: 12 },
    dotSep: { fontSize: 12, marginHorizontal: 2 },
    emptyRecentCard: {
      padding: spacing.xxl,
      borderRadius: radius.md,
      borderWidth: 1,
      alignItems: 'center',
      marginBottom: spacing.xxl,
    },
    emptyIconCircle: {
      width: 48,
      height: 48,
      borderRadius: 24,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.md,
    },
    emptyTitle: {
      fontSize: 15,
      fontWeight: '700',
      marginBottom: 4,
    },
    emptyDesc: {
      fontSize: 12,
      textAlign: 'center',
      marginBottom: spacing.lg,
    },
    emptyActionBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingVertical: 8,
      paddingHorizontal: 16,
      borderRadius: radius.sm,
    },
    emptyActionLabel: {
      color: colors.onBrand,
      fontSize: 13,
      fontWeight: '700',
    },
    infoCard: {
      padding: spacing.lg,
      borderRadius: 16,
      borderWidth: 1,
      marginBottom: spacing.lg,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 4,
      elevation: 1,
    },
    infoCardTitle: {
      fontSize: 15,
      fontWeight: '700',
    },
    helpList: {
      gap: spacing.sm,
    },
    helpRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: spacing.sm,
      gap: spacing.md,
    },
    helpLabel: {
      flex: 1,
      fontSize: 13,
      fontWeight: '600',
    },
    pressed: { opacity: 0.8 },
    modalBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.5)',
      justifyContent: 'flex-end',
    },
    modalContent: {
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      maxHeight: '80%',
      padding: spacing.xl,
    },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: spacing.lg,
    },
    modalHeading: {
      fontSize: 17,
      fontWeight: '700',
    },
    modalCloseBtn: {
      padding: 4,
    },
    modalBody: {
      paddingBottom: spacing.lg,
    },
    modalSection: {
      gap: spacing.md,
    },
    modalStepTitle: {
      fontSize: 14,
      fontWeight: '700',
      marginBottom: 2,
    },
    modalStepDesc: {
      fontSize: 13,
      lineHeight: 18,
    },
    modalActionBtn: {
      paddingVertical: 12,
      borderRadius: radius.md,
      alignItems: 'center',
      marginTop: spacing.md,
    },
    modalActionLabel: {
      color: colors.onBrand,
      fontSize: 14,
      fontWeight: '700',
    },
  });
