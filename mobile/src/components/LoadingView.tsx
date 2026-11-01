import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { colors, spacing } from '@/constants/theme';

type Props = {
  /** Teks di bawah indikator; kosongkan untuk hanya menampilkan indikator. */
  message?: string;
};

/** Indikator pemuatan generik (dipakai langsung atau dibungkus layar spesifik). */
export function LoadingView({ message }: Props) {
  return (
    <View style={styles.centered}>
      <ActivityIndicator size="large" />
      {message ? <Text style={styles.message}>{message}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxxl,
    backgroundColor: colors.background,
  },
  message: { marginTop: spacing.lg, color: colors.text.secondary, fontSize: 13 },
});
