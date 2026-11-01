import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/auth/AuthContext';

declare const __DEV__: boolean;

/** Beranda sementara; konten asli menyusul di sprint berikutnya. */
export default function BerandaScreen() {
  const { user, logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = useCallback(async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
    }
  }, [loggingOut, logout]);

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.heading}>Beranda</Text>
      <Text style={styles.sub}>Konten beranda menyusul di sprint berikutnya.</Text>

      <View style={styles.card}>
        <Text style={styles.cardLabel}>Nama</Text>
        <Text style={styles.cardValue}>{user?.name ?? '-'}</Text>
        <Text style={styles.cardLabel}>Email</Text>
        <Text style={styles.cardValue}>{user?.email ?? '-'}</Text>
        <Text style={styles.cardLabel}>Role</Text>
        <Text style={styles.cardValue}>{user?.role ?? '-'}</Text>
      </View>

      <Pressable
        onPress={handleLogout}
        disabled={loggingOut}
        style={({ pressed }) => [
          styles.button,
          styles.buttonDanger,
          pressed && styles.buttonPressed,
          loggingOut && styles.buttonDisabled,
        ]}>
        {loggingOut ? <ActivityIndicator color="#ffffff" /> : <Text style={styles.buttonLabel}>Keluar</Text>}
      </Pressable>

      {__DEV__ ? <Text style={styles.hint}>Layar uji API (dev): buka rute /dev lewat URL aplikasi.</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 48, backgroundColor: '#f8fafc', flexGrow: 1 },
  heading: { fontSize: 22, fontWeight: '800', color: '#0f172a' },
  sub: { fontSize: 13, color: '#475569', marginTop: 4 },
  card: {
    marginTop: 20,
    padding: 16,
    borderRadius: 10,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  cardLabel: { fontSize: 11, color: '#64748b', marginTop: 8 },
  cardValue: { fontSize: 15, color: '#0f172a', fontWeight: '600' },
  button: {
    marginTop: 16,
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
  },
  buttonDanger: { backgroundColor: '#b91c1c' },
  buttonPressed: { opacity: 0.85 },
  buttonDisabled: { opacity: 0.5 },
  buttonLabel: { color: '#ffffff', fontWeight: '700', fontSize: 14 },
  hint: { marginTop: 20, fontSize: 11, color: '#94a3b8' },
});
