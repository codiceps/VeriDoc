import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

/** Ditampilkan saat bootstrap sesi berjalan; mencegah kedip ke layar login. */
export function SessionLoadingView() {
  return (
    <View style={styles.centered}>
      <ActivityIndicator size="large" />
      <Text style={styles.mutedText}>Memuat sesi…</Text>
    </View>
  );
}

type ErrorProps = {
  message: string;
  onRetry: () => void;
};

/** Ditampilkan saat bootstrap gagal (mis. offline); token tidak dihapus oleh AuthContext. */
export function SessionErrorView({ message, onRetry }: ErrorProps) {
  return (
    <View style={styles.centered}>
      <Text style={styles.errorTitle}>Sesi tidak dapat dimuat</Text>
      <Text style={styles.errorText}>{message}</Text>
      <Pressable
        onPress={onRetry}
        style={({ pressed }) => [styles.button, styles.buttonPrimary, pressed && styles.buttonPressed]}>
        <Text style={styles.buttonLabel}>Coba lagi</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: '#f8fafc' },
  mutedText: { marginTop: 12, color: '#475569', fontSize: 13 },
  errorTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a', textAlign: 'center' },
  errorText: { marginTop: 8, fontSize: 13, color: '#b91c1c', textAlign: 'center' },
  button: {
    marginTop: 16,
    paddingVertical: 13,
    paddingHorizontal: 24,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
  },
  buttonPrimary: { backgroundColor: '#1d4ed8' },
  buttonPressed: { opacity: 0.85 },
  buttonLabel: { color: '#ffffff', fontWeight: '700', fontSize: 14 },
});
