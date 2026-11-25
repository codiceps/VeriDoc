/**
 * App bar VeriDoc: logo PNG dari web login, nama "VeriDoc", lonceng notifikasi,
 * tombol tema, dan avatar inisial akun.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/auth/AuthContext';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/constants/theme';

type Props = { title?: string };

/** Inisial dari nama pengguna (2 karakter pertama tiap kata, maks 2). */
function initialsOf(name?: string): string {
  if (!name || !name.trim()) return 'MT';
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p.charAt(0).toUpperCase()).join('') || 'MT';
}

// resolve logo statically so Metro can bundle it
const LOGO = require('../../assets/images/veridoc-logo.png') as number;

export function AppBar({ title = 'VeriDoc' }: Props) {
  const { colors, isDark, toggleLightDark } = useTheme();
  const { user } = useAuth();
  const styles = makeStyles(colors);

  return (
    <View style={[styles.bar, { backgroundColor: colors.surface, borderBottomColor: colors.line }]}>
      {/* Logo PNG from web */}
      <Image
        source={LOGO}
        style={styles.logoImg}
        contentFit="contain"
        tintColor={isDark ? '#ffffff' : undefined}
      />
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
          <View style={[styles.dot, { backgroundColor: colors.err, borderColor: colors.surface }]} />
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
          <Text style={[styles.avatarText, { color: '#ffffff' }]}>{initialsOf(user?.name)}</Text>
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
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  logoImg: {
    width: 32,
    height: 32,
    borderRadius: 6,
  },
  title: {
    flex: 1,
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.4,
    marginLeft: 2,
  },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  dot: {
    position: 'absolute',
    top: 8,
    right: 9,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    borderWidth: 1.5,
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 4,
  },
  avatarText: { fontSize: 12, fontWeight: '700' },
  pressed: { opacity: 0.7 },
});
