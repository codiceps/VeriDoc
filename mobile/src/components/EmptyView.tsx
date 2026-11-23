import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/constants/theme';

type Props = {
  /** Nama ikon Ionicons; boleh diganti sesuai konteks layar. */
  icon?: ComponentProps<typeof Ionicons>['name'];
  message: string;
  description?: string;
};

/** Tampilan kosong generik (ikon + pesan). */
export function EmptyView({ icon = 'file-tray-outline', message, description }: Props) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  return (
    <View style={styles.centered}>
      <Ionicons name={icon} size={44} color={colors.text.muted} />
      <Text style={styles.message}>{message}</Text>
      {description ? <Text style={styles.description}>{description}</Text> : null}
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
  message: { marginTop: spacing.lg, fontSize: 15, fontWeight: '700', color: colors.text.primary },
  description: { marginTop: spacing.sm, fontSize: 13, color: colors.text.subtle, textAlign: 'center' },
  });
