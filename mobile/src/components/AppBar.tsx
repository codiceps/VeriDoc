/**
 * App bar VeriDoc: hanya menampilkan tombol notifikasi dan tombol tema
 * di sisi kanan atas (logo, judul kiri atas, dan avatar profil dihapus).
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { spacing } from '@/constants/theme';
import { useTheme } from '@/theme/ThemeProvider';

type Props = { title?: string };

export function AppBar(_props: Props) {
  const { colors, isDark, toggleLightDark } = useTheme();

  return (
    <View style={[styles.bar, { backgroundColor: colors.surface, borderBottomColor: colors.line }]}>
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
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingHorizontal: spacing.xl,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.7 },
});
