import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { useAuth } from '@/auth/AuthContext';
import {  radius, spacing, typography  } from '@/constants/theme';
import { useTheme } from '@/theme/ThemeProvider';

/** Beranda (Task 13.0): sapaan + aksi utama, tanpa endpoint/statistik baru. */
export default function BerandaScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const { user } = useAuth();
  const name = user?.name?.trim() ? user.name : '-';

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.heading}>Halo, {name}</Text>
      <Text style={styles.sub}>Ajukan surat, pantau statusnya, dan verifikasi dokumen.</Text>

      <Text style={styles.sectionTitle}>Pengajuan</Text>
      <Pressable
        testID="buat-pengajuan-baru"
        onPress={() => router.push('/pengajuan/baru' as never)}
        style={({ pressed }) => [styles.actionPrimary, pressed && styles.pressed]}>
        <Ionicons name="add-circle-outline" size={20} color={colors.surface} />
        <Text style={styles.actionPrimaryLabel}>Buat pengajuan baru</Text>
      </Pressable>
      <Pressable
        testID="lihat-semua-pengajuan"
        onPress={() => router.push('/pengajuan' as never)}
        style={({ pressed }) => [styles.actionSecondary, pressed && styles.pressed]}>
        <Ionicons name="document-text-outline" size={20} color={colors.primary} />
        <Text style={styles.actionSecondaryLabel}>Lihat semua pengajuan</Text>
      </Pressable>

      <Text style={styles.sectionTitle}>Verifikasi</Text>
      <Pressable
        testID="buka-scan-qr"
        onPress={() => router.push('/scan-qr' as never)}
        style={({ pressed }) => [styles.actionSecondary, pressed && styles.pressed]}>
        <Ionicons name="qr-code-outline" size={20} color={colors.primary} />
        <Text style={styles.actionSecondaryLabel}>Pindai QR Verifikasi</Text>
      </Pressable>
    </ScrollView>
  );
}

const makeStyles = (colors: typeof import('@/constants/theme').colors) =>
  StyleSheet.create({
  content: {
    padding: spacing.xxl,
    paddingBottom: spacing.xl6,
    backgroundColor: colors.background,
    flexGrow: 1,
  },
  heading: { ...typography.heading, color: colors.text.primary },
  sub: { fontSize: 13, color: colors.text.secondary, marginTop: spacing.xs },
  sectionTitle: {
    marginTop: spacing.xxl,
    marginBottom: spacing.md,
    fontSize: 13,
    fontWeight: '700',
    color: colors.text.subtle,
  },
  actionPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
  },
  actionPrimaryLabel: { fontSize: 15, fontWeight: '700', color: colors.surface },
  actionSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: spacing.md,
  },
  actionSecondaryLabel: { fontSize: 14, fontWeight: '600', color: colors.text.primary },
  pressed: { opacity: 0.85 },
});
