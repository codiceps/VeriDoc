import Ionicons from '@expo/vector-icons/Ionicons';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/AuthContext';
import { AppBar } from '@/components/AppBar';
import { radius, spacing } from '@/constants/theme';
import { useTheme } from '@/theme/ThemeProvider';
import { MOBILE_ROLE_ERROR_MESSAGE, isServerRejection, mapApiError } from '@/utils/apiError';

const ROLE_LABELS: Record<string, string> = {
  mahasiswa: 'Mahasiswa',
  baak: 'BAAK',
  kaprodi: 'Kaprodi',
};

function displayValue(value: string | null | undefined): string {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  return trimmed.length > 0 ? trimmed : '-';
}

function initialsOf(name?: string): string {
  if (!name || !name.trim()) return 'MT';
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p.charAt(0).toUpperCase()).join('') || 'MT';
}

export default function ProfilScreen() {
  const { colors, isDark, toggleLightDark } = useTheme();
  const styles = makeStyles(colors);
  const insets = useSafeAreaInsets();
  const bottomPad = 100 + insets.bottom;
  const { user, logout, refreshUser } = useAuth();

  const [refreshing, setRefreshing] = useState(false);
  const [logoutPending, setLogoutPending] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);

  // Preference state

  // Modal sheets state
  const [activeModal, setActiveModal] = useState<'profile' | 'security' | 'faq' | 'about' | null>(null);

  const mountedRef = useRef(true);
  const refreshInFlightRef = useRef(false);
  const logoutInFlightRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const handleRefresh = useCallback(async () => {
    if (refreshInFlightRef.current) return;
    refreshInFlightRef.current = true;
    setRefreshing(true);

    try {
      await refreshUser();
      if (mountedRef.current) {
        setRefreshError(null);
      }
    } catch (err) {
      if (!mountedRef.current) return;

      if (isServerRejection(err)) {
        setRefreshError(null);
      } else if (err instanceof Error && err.message === MOBILE_ROLE_ERROR_MESSAGE) {
        setRefreshError(MOBILE_ROLE_ERROR_MESSAGE);
      } else {
        setRefreshError(mapApiError(err));
      }
    } finally {
      refreshInFlightRef.current = false;
      if (mountedRef.current) {
        setRefreshing(false);
      }
    }
  }, [refreshUser]);

  const handleLogout = useCallback(async () => {
    if (logoutInFlightRef.current) return;
    logoutInFlightRef.current = true;
    setLogoutPending(true);

    try {
      await logout();
    } finally {
      logoutInFlightRef.current = false;
      if (mountedRef.current) {
        setLogoutPending(false);
      }
    }
  }, [logout]);

  const confirmLogout = useCallback(() => {
    if (logoutInFlightRef.current) return;
    Alert.alert('Keluar dari akun?', 'Anda akan keluar dari sesi ini.', [
      { text: 'Batal', style: 'cancel' },
      { text: 'Keluar', style: 'destructive', onPress: () => void handleLogout() },
    ]);
  }, [handleLogout]);

  const appVersion = Constants.expoConfig?.version ?? '1.0.0';

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <AppBar title="Profil" />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: bottomPad }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}>
        {refreshError ? (
          <Text style={[styles.errorText, { color: colors.danger }]} testID="profil-refresh-error">
            {refreshError}
          </Text>
        ) : null}

        {/* ═══ PROFILE HERO ═══ */}
        <View style={styles.profileHero}>
          <View style={[styles.avatarLg, { backgroundColor: colors.avatar }]}>
            <Text style={styles.avatarLgText}>{initialsOf(user?.name)}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.profileName, { color: colors.text.primary }]} numberOfLines={1}>
              {displayValue(user?.name)}
            </Text>
            <Text style={[styles.profileMeta, { color: colors.text.secondary }]}>
              {ROLE_LABELS[user?.role ?? ''] ?? 'Mahasiswa'} · {displayValue(user?.email)}
            </Text>
          </View>
        </View>

        {/* ═══ SECTION: AKUN ═══ */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text.subtle }]}>Akun</Text>
          <View style={[styles.menuCard, { backgroundColor: colors.surface, borderColor: colors.line }]}>
            <Pressable
              onPress={() => setActiveModal('profile')}
              style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}>
              <View style={[styles.menuIconBox, { backgroundColor: colors.surface2 }]}>
                <Ionicons name="person-outline" size={18} color={colors.text.secondary} />
              </View>
              <View style={styles.menuRowBody}>
                <Text style={[styles.menuRowTitle, { color: colors.text.primary }]}>Lihat profil lengkap</Text>
                <Text style={[styles.menuRowDesc, { color: colors.text.subtle }]}>Data pribadi & kontak</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={colors.text.subtle} />
            </Pressable>

            <View style={[styles.rowDivider, { backgroundColor: colors.line }]} />

            <Pressable
              onPress={() => setActiveModal('security')}
              style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}>
              <View style={[styles.menuIconBox, { backgroundColor: colors.surface2 }]}>
                <Ionicons name="lock-closed-outline" size={18} color={colors.text.secondary} />
              </View>
              <View style={styles.menuRowBody}>
                <Text style={[styles.menuRowTitle, { color: colors.text.primary }]}>Keamanan akun</Text>
                <Text style={[styles.menuRowDesc, { color: colors.text.subtle }]}>Sertifikat & kunci digital</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={colors.text.subtle} />
            </Pressable>
          </View>
        </View>

        {/* ═══ SECTION: PREFERENSI ═══ */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text.subtle }]}>Preferensi</Text>
          <View style={[styles.menuCard, { backgroundColor: colors.surface, borderColor: colors.line }]}>
            <View style={styles.menuRow}>
              <View style={[styles.menuIconBox, { backgroundColor: colors.surface2 }]}>
                <Ionicons name="moon-outline" size={18} color={colors.text.secondary} />
              </View>
              <View style={styles.menuRowBody}>
                <Text style={[styles.menuRowTitle, { color: colors.text.primary }]}>Tema gelap</Text>
                <Text style={[styles.menuRowDesc, { color: colors.text.subtle }]}>
                  {isDark ? 'Mode gelap aktif' : 'Mode terang aktif'}
                </Text>
              </View>
              <Switch
                value={isDark}
                onValueChange={toggleLightDark}
                trackColor={{ false: colors.surface3, true: colors.primary }}
                thumbColor="#ffffff"
              />
            </View>

            <View style={[styles.rowDivider, { backgroundColor: colors.line }]} />

            <Pressable
              onPress={() => router.push('/notifikasi' as never)}
              style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}>
              <View style={[styles.menuIconBox, { backgroundColor: colors.surface2 }]}>
                <Ionicons name="notifications-outline" size={18} color={colors.text.secondary} />
              </View>
              <View style={styles.menuRowBody}>
                <Text style={[styles.menuRowTitle, { color: colors.text.primary }]}>Notifikasi</Text>
                <Text style={[styles.menuRowDesc, { color: colors.text.subtle }]}>Status pengajuan & perizinan</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={colors.text.subtle} />
            </Pressable>
          </View>
        </View>

        {/* ═══ SECTION: BANTUAN ═══ */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text.subtle }]}>Bantuan</Text>
          <View style={[styles.menuCard, { backgroundColor: colors.surface, borderColor: colors.line }]}>
            <Pressable
              onPress={() => setActiveModal('faq')}
              style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}>
              <View style={[styles.menuIconBox, { backgroundColor: colors.surface2 }]}>
                <Ionicons name="help-circle-outline" size={18} color={colors.text.secondary} />
              </View>
              <View style={styles.menuRowBody}>
                <Text style={[styles.menuRowTitle, { color: colors.text.primary }]}>Pusat bantuan</Text>
                <Text style={[styles.menuRowDesc, { color: colors.text.subtle }]}>FAQ & panduan verifikasi</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={colors.text.subtle} />
            </Pressable>

            <View style={[styles.rowDivider, { backgroundColor: colors.line }]} />

            <Pressable
              onPress={() => setActiveModal('about')}
              style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}>
              <View style={[styles.menuIconBox, { backgroundColor: colors.surface2 }]}>
                <Ionicons name="information-circle-outline" size={18} color={colors.text.secondary} />
              </View>
              <View style={styles.menuRowBody}>
                <Text style={[styles.menuRowTitle, { color: colors.text.primary }]}>Tentang aplikasi</Text>
                <Text style={[styles.menuRowDesc, { color: colors.text.subtle }]}>VeriDoc v{appVersion}</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={colors.text.subtle} />
            </Pressable>
          </View>
        </View>

        {/* ═══ LOGOUT BUTTON ═══ */}
        <Pressable
          onPress={confirmLogout}
          disabled={logoutPending}
          style={({ pressed }) => [
            styles.logoutBtn,
            { backgroundColor: colors.errSoft, borderColor: colors.err },
            pressed && styles.pressed,
          ]}>
          {logoutPending ? (
            <ActivityIndicator color={colors.danger} />
          ) : (
            <>
              <Ionicons name="log-out-outline" size={18} color={colors.danger} />
              <Text style={[styles.logoutLabel, { color: colors.danger }]}>Keluar dari Akun</Text>
            </>
          )}
        </Pressable>

        <Text style={[styles.versionText, { color: colors.text.subtle }]}>
          VeriDoc Mobile v{appVersion} · STMIK IKMI Cirebon
        </Text>
      </ScrollView>

      {/* ═══ MODAL SHEETS ═══ */}
      <Modal visible={activeModal !== null} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalHeading, { color: colors.text.primary }]}>
                {activeModal === 'profile' && 'Profil Lengkap'}
                {activeModal === 'security' && 'Keamanan & Kriptografi'}
                {activeModal === 'faq' && 'Pusat Bantuan & FAQ'}
                {activeModal === 'about' && 'Tentang VeriDoc'}
              </Text>
              <Pressable hitSlop={8} onPress={() => setActiveModal(null)} style={styles.modalCloseBtn}>
                <Ionicons name="close" size={20} color={colors.text.secondary} />
              </Pressable>
            </View>

            <ScrollView contentContainerStyle={styles.modalBody}>
              {activeModal === 'profile' && (
                <View style={styles.modalDetails}>
                  <View style={styles.infoRow}>
                    <Text style={[styles.infoLabel, { color: colors.text.subtle }]}>Nama Lengkap</Text>
                    <Text style={[styles.infoValue, { color: colors.text.primary }]}>{displayValue(user?.name)}</Text>
                  </View>
                  <View style={styles.infoRow}>
                    <Text style={[styles.infoLabel, { color: colors.text.subtle }]}>Email Kampus</Text>
                    <Text style={[styles.infoValue, { color: colors.text.primary }]}>{displayValue(user?.email)}</Text>
                  </View>
                  <View style={styles.infoRow}>
                    <Text style={[styles.infoLabel, { color: colors.text.subtle }]}>Peran Akun</Text>
                    <Text style={[styles.infoValue, { color: colors.text.primary }]}>
                      {ROLE_LABELS[user?.role ?? ''] ?? '-'}
                    </Text>
                  </View>
                  <View style={styles.infoRow}>
                    <Text style={[styles.infoLabel, { color: colors.text.subtle }]}>User ID</Text>
                    <Text style={[styles.infoValueMono, { color: colors.text.secondary }]}>{user?.id || '-'}</Text>
                  </View>
                </View>
              )}

              {activeModal === 'security' && (
                <View style={styles.modalDetails}>
                  <Text style={[styles.modalParagraph, { color: colors.text.secondary }]}>
                    Sistem ini dilindungi mekanisme keamanan berstandar tinggi:
                  </Text>
                  <View style={[styles.securityBadge, { backgroundColor: colors.okSoft, borderColor: colors.ok }]}>
                    <Ionicons name="shield-checkmark-outline" size={18} color={colors.ok} />
                    <Text style={[styles.securityBadgeText, { color: colors.ok }]}>
                      Infrastruktur Kunci Publik (PKI) X.509
                    </Text>
                  </View>
                  <Text style={[styles.modalBullet, { color: colors.text.secondary }]}>
                    • Tanda tangan digital menggunakan algoritma RSA-2048 / ECDSA P-256.
                  </Text>
                  <Text style={[styles.modalBullet, { color: colors.text.secondary }]}>
                    • Integritas data dijaga oleh fungsi hash SHA-256 per field dan Root Hash.
                  </Text>
                  <Text style={[styles.modalBullet, { color: colors.text.secondary }]}>
                    • Setiap perubahan data pada dokumen terbit akan membatalkan validitas tanda tangan secara deterministik.
                  </Text>
                </View>
              )}

              {activeModal === 'faq' && (
                <View style={styles.modalDetails}>
                  <Text style={[styles.faqQuestion, { color: colors.text.primary }]}>
                    Berapa lama proses penerbitan surat?
                  </Text>
                  <Text style={[styles.faqAnswer, { color: colors.text.secondary }]}>
                    Rata-rata proses 1–2 hari kerja setelah verifikasi berkas oleh BAAK dan penandatanganan oleh Kaprodi.
                  </Text>

                  <Text style={[styles.faqQuestion, { color: colors.text.primary }]}>
                    Bagaimana cara memvalidasi dokumen fisik?
                  </Text>
                  <Text style={[styles.faqAnswer, { color: colors.text.secondary }]}>
                    Pindai QR Code di pojok kanan bawah dokumen cetak menggunakan kamera ponsel untuk melihat catatan keaslian resmi secara langsung.
                  </Text>

                  <Text style={[styles.faqQuestion, { color: colors.text.primary }]}>
                    Apa yang harus dilakukan jika surat ditolak?
                  </Text>
                  <Text style={[styles.faqAnswer, { color: colors.text.secondary }]}>
                    Periksa alasan penolakan pada detail surat, lengkapi berkas yang diminta, dan ajukan kembali permohonan baru.
                  </Text>
                </View>
              )}

              {activeModal === 'about' && (
                <View style={styles.modalDetails}>
                  <Text style={[styles.modalParagraph, { color: colors.text.primary, fontWeight: '700' }]}>
                    VeriDoc V2
                  </Text>
                  <Text style={[styles.modalParagraph, { color: colors.text.secondary }]}>
                    Sistem Informasi Manajemen Surat Akademik dengan Integrasi QR Code untuk Verifikasi Keaslian dan Integritas Dokumen.
                  </Text>
                  <Text style={[styles.modalParagraph, { color: colors.text.subtle, fontSize: 12 }]}>
                    Dikembangkan untuk Program Studi Rekayasa Perangkat Lunak (RPL) STMIK IKMI Cirebon.
                  </Text>
                </View>
              )}
            </ScrollView>

            <Pressable
              onPress={() => setActiveModal(null)}
              style={({ pressed }) => [
                styles.modalCloseButton,
                { backgroundColor: colors.primary },
                pressed && styles.pressed,
              ]}>
              <Text style={styles.modalCloseButtonLabel}>Tutup</Text>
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
    errorText: {
      fontSize: 13,
      marginBottom: spacing.md,
    },
    profileHero: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.lg,
      marginBottom: spacing.xxl,
      paddingVertical: spacing.sm,
    },
    avatarLg: {
      width: 52,
      height: 52,
      borderRadius: 26,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarLgText: {
      fontSize: 18,
      fontWeight: '800',
      color: '#ffffff',
    },
    profileName: {
      fontSize: 18,
      fontWeight: '700',
      letterSpacing: -0.3,
      marginBottom: 3,
    },
    profileMeta: {
      fontSize: 12,
      fontWeight: '500',
    },
    section: {
      marginBottom: spacing.xxl,
    },
    sectionTitle: {
      fontSize: 11,
      fontWeight: '700',
      textTransform: 'uppercase',
      letterSpacing: 0.6,
      marginBottom: spacing.sm,
      marginLeft: 4,
    },
    menuCard: {
      borderRadius: radius.md,
      borderWidth: 1,
      overflow: 'hidden',
    },
    menuRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 12,
      paddingHorizontal: spacing.lg,
      gap: spacing.md,
    },
    menuIconBox: {
      width: 34,
      height: 34,
      borderRadius: radius.sm,
      alignItems: 'center',
      justifyContent: 'center',
    },
    menuRowBody: {
      flex: 1,
    },
    menuRowTitle: {
      fontSize: 14,
      fontWeight: '600',
      marginBottom: 1,
    },
    menuRowDesc: {
      fontSize: 12,
    },
    rowDivider: {
      height: StyleSheet.hairlineWidth,
      marginLeft: 58,
    },
    logoutBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
      paddingVertical: 13,
      borderRadius: radius.md,
      borderWidth: 1,
      marginTop: spacing.md,
      marginBottom: spacing.xl,
    },
    logoutLabel: {
      fontSize: 14,
      fontWeight: '700',
    },
    versionText: {
      textAlign: 'center',
      fontSize: 11,
      fontWeight: '500',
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
    modalDetails: {
      gap: spacing.md,
    },
    infoRow: {
      paddingVertical: 6,
    },
    infoLabel: {
      fontSize: 11,
      fontWeight: '600',
      textTransform: 'uppercase',
      marginBottom: 2,
    },
    infoValue: {
      fontSize: 14,
      fontWeight: '600',
    },
    infoValueMono: {
      fontSize: 12,
      fontFamily: 'monospace',
    },
    modalParagraph: {
      fontSize: 13,
      lineHeight: 19,
    },
    securityBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      padding: 10,
      borderRadius: radius.sm,
      borderWidth: 1,
      marginVertical: 4,
    },
    securityBadgeText: {
      fontSize: 12,
      fontWeight: '700',
    },
    modalBullet: {
      fontSize: 12,
      lineHeight: 18,
    },
    faqQuestion: {
      fontSize: 13,
      fontWeight: '700',
      marginTop: 4,
    },
    faqAnswer: {
      fontSize: 12,
      lineHeight: 18,
      marginBottom: 6,
    },
    modalCloseButton: {
      paddingVertical: 12,
      borderRadius: radius.md,
      alignItems: 'center',
      marginTop: spacing.md,
    },
    modalCloseButtonLabel: {
      color: '#ffffff',
      fontSize: 14,
      fontWeight: '700',
    },
  });
