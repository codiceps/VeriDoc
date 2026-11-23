import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { spacing, radius } from '@/constants/theme';

type Props = {
  message: string;
  onRetry: () => void;
  /** Judul opsional di atas pesan (mis. "Sesi tidak dapat dimuat"). */
  title?: string;
  retryLabel?: string;
};

/** Pesan error + tombol "Coba lagi". Pesan harus sudah dalam Bahasa Indonesia. */
export function ErrorView({ message, onRetry, title, retryLabel = 'Coba lagi' }: Props) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  return (
    <View style={styles.centered}>
      {title ? <Text style={styles.title}>{title}</Text> : null}
      <Text style={styles.message}>{message}</Text>
      <Pressable
        onPress={onRetry}
        style={({ pressed }) => [
          styles.button,
          styles.buttonPrimary,
          pressed && styles.buttonPressed,
        ]}>
        <Text style={styles.buttonLabel}>{retryLabel}</Text>
      </Pressable>
    </View>
  );
}

const makeStyles = (colors: typeof import('@/constants/theme').colors) =>
  StyleSheet.create({
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxxl,
    backgroundColor: colors.background,
  },
  title: { fontSize: 18, fontWeight: '800', color: colors.text.primary, textAlign: 'center' },
  message: { marginTop: spacing.md, fontSize: 13, color: colors.danger, textAlign: 'center' },
  button: {
    marginTop: spacing.xl,
    paddingVertical: 13,
    paddingHorizontal: spacing.xxxl,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
  },
  buttonPrimary: { backgroundColor: colors.primary },
  buttonPressed: { opacity: 0.85 },
  buttonLabel: { color: colors.surface, fontWeight: '700', fontSize: 14 },
  });
