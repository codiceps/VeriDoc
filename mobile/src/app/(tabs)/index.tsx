import { ScrollView, StyleSheet, Text } from 'react-native';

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
});
