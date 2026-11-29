import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ErrorView } from '@/components/ErrorView';
import { LoadingView } from '@/components/LoadingView';
import { ServerSettingsLink } from '@/components/ServerSettingsLink';
import { spacing } from '@/constants/theme';
import { useTheme } from '@/theme/ThemeProvider';

/** Pembungkus tipis LoadingView untuk fase bootstrap sesi. */
export function SessionLoadingView() {
  return <LoadingView message="Memuat sesi…" />;
}

type ErrorProps = {
  message: string;
  onRetry: () => void;
};

/** Pembungkus tipis ErrorView untuk bootstrap gagal (mis. offline); token tidak dihapus oleh AuthContext. */
export function SessionErrorView({ message, onRetry }: ErrorProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = makeStyles(colors);
  return (
    <View
      style={[
        styles.centered,
        { paddingBottom: Math.max(insets.bottom, spacing.lg) },
      ]}>
      <ErrorView message={message} onRetry={onRetry} title="Sesi tidak dapat dimuat" />
      <ServerSettingsLink />
    </View>
  );
}

const makeStyles = (colors: typeof import('@/constants/theme').colors) =>
  StyleSheet.create({
  // ErrorView sudah flex:1; View ini hanya menegakkan latar agar konsisten
  // saat dipakai di dalam navigator yang berlatar berbeda.
  centered: { flex: 1, backgroundColor: colors.background },
  });
