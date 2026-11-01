import { StyleSheet, View } from 'react-native';

import { ErrorView } from '@/components/ErrorView';
import { LoadingView } from '@/components/LoadingView';
import { colors } from '@/constants/theme';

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
  return (
    <View style={styles.centered}>
      <ErrorView message={message} onRetry={onRetry} title="Sesi tidak dapat dimuat" />
    </View>
  );
}

const styles = StyleSheet.create({
  // ErrorView sudah flex:1; View ini hanya menegakkan latar agar konsisten
  // saat dipakai di dalam navigator yang berlatar berbeda.
  centered: { flex: 1, backgroundColor: colors.background },
});
