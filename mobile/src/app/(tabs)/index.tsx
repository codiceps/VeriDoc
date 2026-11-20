import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { useAuth } from '@/auth/AuthContext';

declare const __DEV__: boolean;

/** Beranda sementara; tombol Keluar ada di tab Profil. */
export default function BerandaScreen() {
  const { user } = useAuth();
  const name = user?.name?.trim() ? user.name : '-';
  const email = user?.email?.trim() ? user.email : '-';

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.heading}>Halo, {name}</Text>
      <Text style={styles.sub}>{email}</Text>
      <Text style={styles.note}>Konten beranda menyusul di sprint berikutnya.</Text>

      <Pressable
        testID="buka-scan-qr"
        onPress={() => router.push('/scan-qr' as never)}
        style={({ pressed }) => [styles.scanButton, pressed && styles.scanPressed]}>
        <Ionicons name="qr-code-outline" size={20} color="#ffffff" />
        <Text style={styles.scanLabel}>Pindai QR Verifikasi</Text>
      </Pressable>

      {__DEV__ ? <Text style={styles.hint}>Layar uji API (dev): buka rute /dev lewat URL aplikasi.</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 48, backgroundColor: '#f8fafc', flexGrow: 1 },
  heading: { fontSize: 22, fontWeight: '800', color: '#0f172a' },
  sub: { fontSize: 13, color: '#475569', marginTop: 4 },
  note: { marginTop: 20, fontSize: 13, color: '#475569' },
  hint: { marginTop: 20, fontSize: 11, color: '#94a3b8' },
  scanButton: {
    marginTop: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: '#1d4ed8',
  },
  scanPressed: { opacity: 0.85 },
  scanLabel: { fontSize: 15, fontWeight: '700', color: '#ffffff' },
});
