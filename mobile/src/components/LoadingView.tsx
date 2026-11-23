import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/constants/theme';

type Props = {
  /** Teks di bawah indikator; kosongkan untuk hanya menampilkan indikator. */
  message?: string;
};

/** Indikator pemuatan generik (dipakai langsung atau dibungkus layar spesifik). */
export function LoadingView({ message }: Props) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  return (
    <View style={styles.centered}>
      <ActivityIndicator size="large" />
      {message ? <Text style={styles.message}>{message}</Text> : null}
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
  message: { marginTop: spacing.lg, color: colors.text.secondary, fontSize: 13 },
  });
