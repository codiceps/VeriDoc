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

import { listMyDocuments, type DocumentSummary } from '@/api/documents';
import { useAuth } from '@/auth/AuthContext';
import { AppBar } from '@/components/AppBar';
import { JENIS_SURAT_LABELS } from '@/constants/applicationForm';
import { radius, spacing } from '@/constants/theme';
import { useTheme } from '@/theme/ThemeProvider';
import { formatDateIndo, relativeTimeIndo, statusMeta } from '@/utils/documentStatus';

const OPEN_H = 8;
const CLOSE_H = 16;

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

  const [documents, setDocuments] = useState<DocumentSummary[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());

  // Modals state
  const [activeModal, setActiveModal] = useState<'panduan' | 'admin' | 'tnc' | null>(null);

  const mountedRef = useRef(true);

  // Live clock
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  const loadDocuments = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const data = await listMyDocuments();
      if (mountedRef.current) {
        setDocuments(data.documents);
      }
    } catch {
      // diam-diam bila gagal di beranda agar tidak mengganggu UI
    } finally {
      if (mountedRef.current) {
        setRefreshing(false);
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      mountedRef.current = true;
      void loadDocuments();
      return () => {
        mountedRef.current = false;
      };
    }, [loadDocuments])
  );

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

  // Operational hours calculation
  const { isOpen, workProgressPercent, formattedTime, formattedDate } = useMemo(() => {
    const now = currentTime;
    const h = now.getHours();
    const m = now.getMinutes();
    const day = now.getDay();
    const weekday = day >= 1 && day <= 5;
    const open = weekday && h >= OPEN_H && h < CLOSE_H;

    let progress = 0;
    if (weekday) {
      const totalMin = (CLOSE_H - OPEN_H) * 60;
      const curMin = h * 60 + m;
      progress = Math.min(100, Math.max(0, ((curMin - OPEN_H * 60) / totalMin) * 100));
    }

    const pad = (n: number) => String(n).padStart(2, '0');
    const timeStr = `${pad(h)}:${pad(m)} WIB`;
    const dateStr = now.toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'short',
    });

    return {
      isOpen: open,
      workProgressPercent: Math.round(progress),
      formattedTime: timeStr,
      formattedDate: dateStr,
    };
  }, [currentTime]);

  // Onboarding steps count
  const onboarding = useMemo(() => {
    const step1 = true; // profil terdaftar
    const step2 = true; // email kampus
    const step3 = documents.length > 0; // permohonan pertama
    const step4 = documents.some((d) => d.status === 'SELESAI'); // unduh dokumen
    const doneCount = [step1, step2, step3, step4].filter(Boolean).length;
    const percent = Math.round((doneCount / 4) * 100);
    return { step1, step2, step3, step4, doneCount, percent };
  }, [documents]);

  const recentDocuments = useMemo(() => documents.slice(0, 2), [documents]);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <AppBar title="VeriDoc" />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: bottomPad }]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadDocuments(true)}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }>
        {/* ═══ 1. GREETING ═══ */}
        <View style={styles.greetingSection}>
          <Text style={[styles.greetingTitle, { color: colors.text.primary }]}>
            {greetingFor(currentTime.getHours())},{' '}
            <Text style={{ fontWeight: '700' }}>{user?.name || 'Mahasiswa Test'}</Text>
          </Text>
          <View style={styles.greetingSubRow}>
            <View
              style={[
                styles.statusChip,
                {
                  backgroundColor: isOpen ? colors.okSoft : colors.surface3,
                  borderColor: isOpen ? colors.ok : colors.line,
                },
              ]}>
              <View
                style={[
                  styles.pulseDot,
                  { backgroundColor: isOpen ? colors.ok : colors.text.subtle },
                ]}
              />
              <Text
                style={[
                  styles.statusChipText,
                  { color: isOpen ? colors.ok : colors.text.secondary },
                ]}>
                {isOpen ? 'Layanan buka' : 'Layanan tutup'}
              </Text>
            </View>
            <Text style={[styles.sepDot, { color: colors.text.subtle }]}>•</Text>
            <Text style={[styles.greetingDate, { color: colors.text.secondary }]}>{formattedDate}</Text>
          </View>
        </View>

        {/* ═══ 2. STATS GRID ═══ */}
        <View style={styles.statsGrid}>
          {/* Total */}
          <Pressable
            onPress={() => router.push('/pengajuan' as never)}
            style={({ pressed }) => [
              styles.statCard,
              { backgroundColor: colors.infoSoft, borderColor: colors.info },
              pressed && styles.pressed,
            ]}>
            <View style={[styles.statIconCircle, { backgroundColor: colors.surface }]}>
              <Ionicons name="document-text-outline" size={18} color={colors.info} />
            </View>
            <Text style={[styles.statNumber, { color: colors.text.primary }]}>{stats.all}</Text>
            <Text style={[styles.statLabel, { color: colors.text.secondary }]}>Total</Text>
          </Pressable>

          {/* Menunggu */}
          <Pressable
            onPress={() => router.push('/pengajuan' as never)}
            style={({ pressed }) => [
              styles.statCard,
              { backgroundColor: colors.warnSoft, borderColor: colors.warn },
              pressed && styles.pressed,
            ]}>
            <View style={[styles.statIconCircle, { backgroundColor: colors.surface }]}>
              <Ionicons name="time-outline" size={18} color={colors.warn} />
            </View>
            <Text style={[styles.statNumber, { color: colors.text.primary }]}>{stats.wait}</Text>
            <Text style={[styles.statLabel, { color: colors.text.secondary }]}>Menunggu</Text>
          </Pressable>

          {/* Selesai */}
          <Pressable
            onPress={() => router.push('/pengajuan' as never)}
            style={({ pressed }) => [
              styles.statCard,
              { backgroundColor: colors.okSoft, borderColor: colors.ok },
              pressed && styles.pressed,
            ]}>
            <View style={[styles.statIconCircle, { backgroundColor: colors.surface }]}>
              <Ionicons name="checkmark-circle-outline" size={18} color={colors.ok} />
            </View>
            <Text style={[styles.statNumber, { color: colors.text.primary }]}>{stats.done}</Text>
            <Text style={[styles.statLabel, { color: colors.text.secondary }]}>Selesai</Text>
          </Pressable>

          {/* Ditolak */}
          <Pressable
            onPress={() => router.push('/pengajuan' as never)}
            style={({ pressed }) => [
              styles.statCard,
              { backgroundColor: colors.errSoft, borderColor: colors.err },
              pressed && styles.pressed,
            ]}>
            <View style={[styles.statIconCircle, { backgroundColor: colors.surface }]}>
              <Ionicons name="close-circle-outline" size={18} color={colors.err} />
            </View>
            <Text style={[styles.statNumber, { color: colors.text.primary }]}>{stats.reject}</Text>
            <Text style={[styles.statLabel, { color: colors.text.secondary }]}>Ditolak</Text>
          </Pressable>
        </View>

        {/* ═══ 3. TINDAKAN CEPAT ═══ */}
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionTitle, { color: colors.text.primary }]}>Tindakan Cepat</Text>
        </View>

        <View style={styles.actionsList}>
          {/* Surat Aktif Kuliah */}
          <Pressable
            onPress={() => router.push('/pengajuan/baru' as never)}
            style={({ pressed }) => [
              styles.actionItem,
              { backgroundColor: colors.surface, borderColor: colors.line },
              pressed && styles.pressed,
            ]}>
            <View style={[styles.actionIconBox, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="document-outline" size={20} color={colors.primary} />
            </View>
            <View style={styles.actionBody}>
              <Text style={[styles.actionTitle, { color: colors.text.primary }]}>Surat Aktif Kuliah</Text>
              <Text style={[styles.actionDesc, { color: colors.text.secondary }]}>
                Untuk beasiswa, bank, atau instansi
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.text.subtle} />
          </Pressable>

          {/* Surat Keterangan Lulus */}
          <Pressable
            onPress={() => router.push('/pengajuan/baru' as never)}
            style={({ pressed }) => [
              styles.actionItem,
              { backgroundColor: colors.surface, borderColor: colors.line },
              pressed && styles.pressed,
            ]}>
            <View style={[styles.actionIconBox, { backgroundColor: colors.okSoft }]}>
              <Ionicons name="school-outline" size={20} color={colors.ok} />
            </View>
            <View style={styles.actionBody}>
              <Text style={[styles.actionTitle, { color: colors.text.primary }]}>Surat Keterangan Lulus</Text>
              <Text style={[styles.actionDesc, { color: colors.text.secondary }]}>
                SKL sementara untuk melamar kerja
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.text.subtle} />
          </Pressable>

          {/* Lacak & Unduh Dokumen */}
          <Pressable
            onPress={() => router.push('/pengajuan' as never)}
            style={({ pressed }) => [
              styles.actionItem,
              { backgroundColor: colors.surface, borderColor: colors.line },
              pressed && styles.pressed,
            ]}>
            <View style={[styles.actionIconBox, { backgroundColor: colors.infoSoft }]}>
              <Ionicons name="download-outline" size={20} color={colors.info} />
            </View>
            <View style={styles.actionBody}>
              <Text style={[styles.actionTitle, { color: colors.text.primary }]}>Lacak & Unduh Dokumen</Text>
              <Text style={[styles.actionDesc, { color: colors.text.secondary }]}>
                Cek status dan unduh PDF terbit
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.text.subtle} />
          </Pressable>

          {/* Pindai QR Verifikasi */}
          <Pressable
            onPress={() => router.push('/scan-qr' as never)}
            style={({ pressed }) => [
              styles.actionItem,
              { backgroundColor: colors.surface, borderColor: colors.line },
              pressed && styles.pressed,
            ]}>
            <View style={[styles.actionIconBox, { backgroundColor: colors.warnSoft }]}>
              <Ionicons name="qr-code-outline" size={20} color={colors.warn} />
            </View>
            <View style={styles.actionBody}>
              <Text style={[styles.actionTitle, { color: colors.text.primary }]}>Pindai QR Verifikasi</Text>
              <Text style={[styles.actionDesc, { color: colors.text.secondary }]}>
                Validasi keaslian dokumen digital resmi
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.text.subtle} />
          </Pressable>
        </View>

        {/* ═══ 4. PERMOHONAN TERBARU ═══ */}
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionTitle, { color: colors.text.primary }]}>Permohonan Terbaru</Text>
          <Pressable
            hitSlop={8}
            onPress={() => router.push('/pengajuan' as never)}
            style={styles.seeAllBtn}>
            <Text style={[styles.seeAllText, { color: colors.primary }]}>Lihat semua</Text>
            <Ionicons name="chevron-forward" size={13} color={colors.primary} />
          </Pressable>
        </View>

        {recentDocuments.length === 0 ? (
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
              <Ionicons name="add" size={16} color="#ffffff" />
              <Text style={styles.emptyActionLabel}>Ajukan Sekarang</Text>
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

        {/* ═══ 5. PERSIAPAN AKUN ═══ */}
        <View style={[styles.infoCard, { backgroundColor: colors.surface, borderColor: colors.line }]}>
          <View style={styles.onboardHead}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.infoCardTitle, { color: colors.text.primary }]}>Persiapan Akun</Text>
              <Text style={[styles.infoCardSub, { color: colors.text.secondary }]}>
                {onboarding.doneCount} dari 4 langkah selesai
              </Text>
            </View>
            <View style={[styles.badgeProgress, { backgroundColor: colors.primarySoft }]}>
              <Text style={[styles.badgeProgressText, { color: colors.primary }]}>{onboarding.percent}%</Text>
            </View>
          </View>

          <View style={styles.onboardList}>
            <View style={styles.onboardItem}>
              <Ionicons
                name={onboarding.step1 ? 'checkmark-circle' : 'ellipse-outline'}
                size={16}
                color={onboarding.step1 ? colors.ok : colors.text.subtle}
              />
              <Text
                style={[
                  styles.onboardText,
                  { color: onboarding.step1 ? colors.text.primary : colors.text.secondary },
                ]}>
                Lengkapi data profil
              </Text>
            </View>

            <View style={styles.onboardItem}>
              <Ionicons
                name={onboarding.step2 ? 'checkmark-circle' : 'ellipse-outline'}
                size={16}
                color={onboarding.step2 ? colors.ok : colors.text.subtle}
              />
              <Text
                style={[
                  styles.onboardText,
                  { color: onboarding.step2 ? colors.text.primary : colors.text.secondary },
                ]}>
                Verifikasi email kampus
              </Text>
            </View>

            <View style={styles.onboardItem}>
              <Ionicons
                name={onboarding.step3 ? 'checkmark-circle' : 'ellipse-outline'}
                size={16}
                color={onboarding.step3 ? colors.ok : colors.text.subtle}
              />
              <Text
                style={[
                  styles.onboardText,
                  { color: onboarding.step3 ? colors.text.primary : colors.text.secondary },
                ]}>
                Ajukan surat pertama
              </Text>
            </View>

            <View style={styles.onboardItem}>
              <Ionicons
                name={onboarding.step4 ? 'checkmark-circle' : 'ellipse-outline'}
                size={16}
                color={onboarding.step4 ? colors.ok : colors.text.subtle}
              />
              <Text
                style={[
                  styles.onboardText,
                  { color: onboarding.step4 ? colors.text.primary : colors.text.secondary },
                ]}>
                Unduh dokumen PDF
              </Text>
            </View>
          </View>
        </View>

        {/* ═══ 6. LAYANAN AKADEMIK ═══ */}
        <View style={[styles.infoCard, { backgroundColor: colors.surface, borderColor: colors.line }]}>
          <View style={styles.serviceStatusRow}>
            <View
              style={[
                styles.statusChip,
                {
                  backgroundColor: isOpen ? colors.okSoft : colors.surface3,
                  borderColor: isOpen ? colors.ok : colors.line,
                },
              ]}>
              <View
                style={[
                  styles.pulseDot,
                  { backgroundColor: isOpen ? colors.ok : colors.text.subtle },
                ]}
              />
              <Text
                style={[
                  styles.statusChipText,
                  { color: isOpen ? colors.ok : colors.text.secondary },
                ]}>
                {isOpen ? 'Layanan buka' : 'Layanan tutup'}
              </Text>
            </View>
            <Text style={[styles.liveClockText, { color: colors.text.primary }]}>{formattedTime}</Text>
          </View>

          <Text style={[styles.infoCardTitle, { color: colors.text.primary, marginTop: spacing.xs }]}>
            Layanan Akademik
          </Text>
          <Text style={[styles.infoCardSub, { color: colors.text.secondary, marginBottom: spacing.md }]}>
            Senin–Jumat, 08.00–16.00 WIB
          </Text>

          <View style={[styles.progressBarTrack, { backgroundColor: colors.surface3 }]}>
            <View
              style={[
                styles.progressBarFill,
                {
                  width: `${workProgressPercent}%`,
                  backgroundColor: isOpen ? colors.primary : colors.text.subtle,
                },
              ]}
            />
          </View>

          <View style={styles.serviceMetaRow}>
            <Text style={[styles.serviceMetaLabel, { color: colors.text.subtle }]}>Jam operasional</Text>
            <Text style={[styles.serviceMetaValue, { color: colors.text.primary }]}>
              {isOpen ? `${workProgressPercent}% hari kerja` : 'Di luar jam kerja'}
            </Text>
          </View>

          <View style={[styles.serviceFootBox, { borderTopColor: colors.line }]}>
            <Text style={[styles.serviceFootText, { color: colors.text.secondary }]}>
              Antrian saat ini <Text style={{ fontWeight: '700', color: colors.text.primary }}>{stats.wait} permohonan</Text> · estimasi <Text style={{ fontWeight: '700', color: colors.text.primary }}>1–2 hari kerja</Text>.
            </Text>
          </View>
        </View>

        {/* ═══ 7. BUTUH BANTUAN ═══ */}
        <View style={[styles.infoCard, { backgroundColor: colors.surface, borderColor: colors.line }]}>
          <Text style={[styles.infoCardTitle, { color: colors.text.primary, marginBottom: spacing.sm }]}>
            Butuh Bantuan?
          </Text>

          <View style={styles.helpList}>
            <Pressable
              onPress={() => setActiveModal('panduan')}
              style={({ pressed }) => [styles.helpRow, pressed && styles.pressed]}>
              <Ionicons name="help-circle-outline" size={18} color={colors.primary} />
              <Text style={[styles.helpLabel, { color: colors.text.primary }]}>Panduan pengajuan surat</Text>
              <Ionicons name="chevron-forward" size={14} color={colors.text.subtle} />
            </Pressable>

            <Pressable
              onPress={() => setActiveModal('admin')}
              style={({ pressed }) => [styles.helpRow, pressed && styles.pressed]}>
              <Ionicons name="chatbubble-ellipses-outline" size={18} color={colors.ok} />
              <Text style={[styles.helpLabel, { color: colors.text.primary }]}>Hubungi admin akademik</Text>
              <Ionicons name="chevron-forward" size={14} color={colors.text.subtle} />
            </Pressable>

            <Pressable
              onPress={() => setActiveModal('tnc')}
              style={({ pressed }) => [styles.helpRow, pressed && styles.pressed]}>
              <Ionicons name="document-text-outline" size={18} color={colors.info} />
              <Text style={[styles.helpLabel, { color: colors.text.primary }]}>Syarat & ketentuan</Text>
              <Ionicons name="chevron-forward" size={14} color={colors.text.subtle} />
            </Pressable>
          </View>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* ═══ MODALS ═══ */}
      <Modal visible={activeModal !== null} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalHeading, { color: colors.text.primary }]}>
                {activeModal === 'panduan' && 'Panduan Pengajuan'}
                {activeModal === 'admin' && 'Kontak Admin Akademik'}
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
                    Tuliskan instansi tujuan dan keperluan secara jelas agar berkas cepat diverifikasi.
                  </Text>

                  <Text style={[styles.modalStepTitle, { color: colors.text.primary }]}>3. Verifikasi & TTD Digital</Text>
                  <Text style={[styles.modalStepDesc, { color: colors.text.secondary }]}>
                    BAAK memverifikasi keabsahan data, lalu Kaprodi menandatangani secara digital dengan RSA-2048.
                  </Text>

                  <Text style={[styles.modalStepTitle, { color: colors.text.primary }]}>4. Unduh & Validasi QR</Text>
                  <Text style={[styles.modalStepDesc, { color: colors.text.secondary }]}>
                    Dokumen PDF terbit terlindungi Root Hash SHA-256 dan dapat divalidasi keasliannya via pemindaian QR Code.
                  </Text>
                </View>
              )}

              {activeModal === 'admin' && (
                <View style={styles.modalSection}>
                  <Text style={[styles.modalStepDesc, { color: colors.text.secondary }]}>
                    Jika mengalami kendala administrasi, silakan hubungi bagian pelayanan BAAK:
                  </Text>
                  <View style={[styles.contactCard, { backgroundColor: colors.surface2, borderColor: colors.line }]}>
                    <Text style={[styles.contactTitle, { color: colors.text.primary }]}>BAAK STMIK IKMI Cirebon</Text>
                    <Text style={[styles.contactItem, { color: colors.text.secondary }]}>📍 Gedung Rektorat Lt. 1</Text>
                    <Text style={[styles.contactItem, { color: colors.text.secondary }]}>📞 WhatsApp: 0812-3456-7890</Text>
                    <Text style={[styles.contactItem, { color: colors.text.secondary }]}>✉️ Email: baak@ikmi.ac.id</Text>
                    <Text style={[styles.contactItem, { color: colors.text.secondary }]}>⏰ Jam Kerja: 08.00 - 16.00 WIB</Text>
                  </View>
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
      fontSize: 22,
      letterSpacing: -0.4,
      marginBottom: 6,
    },
    greetingSubRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    statusChip: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 2,
      paddingHorizontal: 8,
      borderRadius: 12,
      borderWidth: 1,
      gap: 5,
    },
    pulseDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
    },
    statusChipText: {
      fontSize: 11,
      fontWeight: '600',
    },
    sepDot: {
      fontSize: 12,
    },
    greetingDate: {
      fontSize: 12,
      fontWeight: '500',
    },
    statsGrid: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginBottom: spacing.xxl,
    },
    statCard: {
      flex: 1,
      paddingVertical: 14,
      paddingHorizontal: 10,
      borderRadius: 16,
      borderWidth: 1,
      alignItems: 'center',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.07,
      shadowRadius: 6,
      elevation: 2,
    },
    statIconCircle: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 7,
    },
    statNumber: {
      fontSize: 20,
      fontWeight: '800',
      marginBottom: 2,
      letterSpacing: -0.5,
    },
    statLabel: {
      fontSize: 10.5,
      fontWeight: '600',
    },
    sectionHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.md,
    },
    sectionTitle: {
      fontSize: 15,
      fontWeight: '700',
      letterSpacing: -0.2,
    },
    seeAllBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 2,
    },
    seeAllText: {
      fontSize: 12,
      fontWeight: '700',
    },
    actionsList: {
      gap: spacing.sm,
      marginBottom: spacing.xxl,
    },
    actionItem: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: spacing.lg,
      borderRadius: 16,
      borderWidth: 1,
      gap: spacing.md,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 4,
      elevation: 1,
    },
    actionIconBox: {
      width: 44,
      height: 44,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    actionBody: {
      flex: 1,
    },
    actionTitle: {
      fontSize: 14,
      fontWeight: '700',
      marginBottom: 2,
    },
    actionDesc: {
      fontSize: 12,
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
      color: '#ffffff',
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
    onboardHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.md,
    },
    infoCardTitle: {
      fontSize: 15,
      fontWeight: '700',
    },
    infoCardSub: {
      fontSize: 12,
      marginTop: 2,
    },
    badgeProgress: {
      paddingVertical: 3,
      paddingHorizontal: 8,
      borderRadius: 12,
    },
    badgeProgressText: {
      fontSize: 12,
      fontWeight: '800',
    },
    onboardList: {
      gap: spacing.sm,
    },
    onboardItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    onboardText: {
      fontSize: 13,
      fontWeight: '500',
    },
    serviceStatusRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.xs,
    },
    liveClockText: {
      fontSize: 12,
      fontFamily: 'monospace',
      fontWeight: '700',
    },
    progressBarTrack: {
      height: 6,
      borderRadius: 3,
      overflow: 'hidden',
      marginBottom: 6,
    },
    progressBarFill: {
      height: '100%',
      borderRadius: 3,
    },
    serviceMetaRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: spacing.md,
    },
    serviceMetaLabel: { fontSize: 11 },
    serviceMetaValue: { fontSize: 11, fontWeight: '700' },
    serviceFootBox: {
      borderTopWidth: StyleSheet.hairlineWidth,
      paddingTop: spacing.md,
    },
    serviceFootText: { fontSize: 12, lineHeight: 17 },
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
    contactCard: {
      padding: spacing.lg,
      borderRadius: radius.md,
      borderWidth: 1,
      gap: 6,
      marginTop: spacing.sm,
    },
    contactTitle: {
      fontSize: 14,
      fontWeight: '700',
      marginBottom: 4,
    },
    contactItem: {
      fontSize: 13,
    },
    modalActionBtn: {
      paddingVertical: 12,
      borderRadius: radius.md,
      alignItems: 'center',
      marginTop: spacing.md,
    },
    modalActionLabel: {
      color: '#ffffff',
      fontSize: 14,
      fontWeight: '700',
    },
  });
