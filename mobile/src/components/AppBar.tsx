/**
 * App bar ala acuan (mobil_ui.html): logo, judul layar, lonceng (Notifikasi),
 * tombol tema terang/gelap, avatar inisial (Profil). Dipasang di tiap tab
 * (bukan root) agar rute push (detail, scan-qr, dsb.) tetap tanpa app bar.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/constants/theme';

type Props = { title: string };

/** Inisial dari nama pengguna (2 karakter pertama tiap kata, maks 2). */
function initialsOf(name?: string): string {
  if (!name || !name.trim()) return 'VD';
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p.charAt(0).toUpperCase()).join('') || 'VD';
}

export function AppBar({ title }: Props) {
  const { colors, isDark, toggleLightDark } = useTheme();
  const styles = makeStyles(colors);

  return (
    <View style={[styles.bar, { backgroundColor: colors.surface, borderBottomColor: colors.line }]}>
      <View style={[styles.logo, { backgroundColor: colors.primary }]}>
        <Text style={[styles.logoText, { color: colors.onBrand }]}>V</Text>
      </View>
      <Text style={[styles.title, { color: colors.text.primary }]} numberOfLines={1}>
        {title}
      </Text>
      <View style={styles.actions}>
        <Pressable
          testID="appbar-notifikasi"
          accessibilityLabel="Notifikasi"
          onPress={() => router.push('/notifikasi' as never)}
          hitSlop={10}
          style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}>
          <Ionicons name="notifications-outline" size={20} color={colors.text.secondary} />
        </Pressable>
        <Pressable
          testID="appbar-tema"
          accessibilityLabel="Ganti tema"
          onPress={toggleLightDark}
          hitSlop={10}
          style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}>
          <Ionicons name={isDark ? 'sunny-outline' : 'moon-outline'} size={20} color={colors.text.secondary} />
        </Pressable>
        <Pressable
          testID="appbar-profil"
          accessibilityLabel="Profil"
          onPress={() => router.push('/profil' as never)}
          hitSlop={6}
          style={({ pressed }) => [styles.avatar, { backgroundColor: colors.avatar }, pressed && styles.pressed]}>
          <Text style={styles.avatarText}>{initialsOf('VeriDoc')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const makeStyles = (colors: typeof import('@/constants/theme').colors) =>
  StyleSheet.create({
  bar: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  logo: {
    width: 28,
    height: 28,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: { fontSize: 14, fontWeight: '800' },
  title: { flex: 1, fontSize: 16, fontWeight: '700' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  iconBtn: { padding: spacing.sm, borderRadius: radius.sm },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 2,
  },
  avatarText: { fontSize: 12, fontWeight: '700' },
  pressed: { opacity: 0.7 },
});
