import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from 'expo-router';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { useCallback, useEffect, useState } from 'react';
import {
  AppState,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { radius, spacing, typography } from '@/constants/theme';
import { useTheme } from '@/theme/ThemeProvider';

type PermissionState = 'unknown' | 'granted' | 'denied';

/**
 * Notifikasi (Task 12.1B): layar informasi jujur, TANPA daftar riwayat
 * (backend hanya SSE, tanpa endpoint daftar) dan tanpa badge (ditunda).
 * Isi: penjelasan push otomatis per status, status izin (dibaca ulang saat
 * layar fokus / app kembali aktif, TANPA meminta izin), status registrasi
 * perangkat, tombol buka pengaturan sistem.
 */
export default function NotifikasiScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const [permission, setPermission] = useState<PermissionState>('unknown');
  const [registered, setRegistered] = useState<boolean | null>(null);

  const readState = useCallback(async () => {
    try {
      const settings = await Notifications.getPermissionsAsync(); // TIDAK meminta izin
      setPermission(settings.granted ? 'granted' : 'denied');
    } catch {
      setPermission('unknown');
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void readState();
      // Baca ulang saat app kembali aktif (mis. izin diubah di pengaturan sistem).
      const sub = AppState.addEventListener('change', (state) => {
        if (state === 'active') void readState();
      });
      return () => sub.remove();
    }, [readState]),
  );

  useEffect(() => {
    // Status registrasi dari cache SecureStore (tanpa memanggil backend).
    void (async () => {
      try {
        const token = await SecureStore.getItemAsync('veridoc_push_token');
        setRegistered(typeof token === 'string' && token.length > 0);
      } catch {
        setRegistered(null);
      }
    })();
  }, []);

  const permissionLabel =
    permission === 'granted' ? 'Diizinkan' : permission === 'denied' ? 'Tidak diizinkan' : 'Tidak diketahui';

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.heading}>Notifikasi</Text>
        <Text style={styles.sub}>
          Notifikasi didorong otomatis ke perangkat Anda saat status pengajuan berubah.
        </Text>

        <View style={styles.card}>
          <View style={styles.row}>
            <Ionicons name="notifications-outline" size={20} color={colors.text.secondary} />
            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>Izin notifikasi: {permissionLabel}</Text>
              <Text style={styles.rowDesc}>
                {permission === 'granted'
                  ? 'Perangkat Anda boleh menampilkan notifikasi.'
                  : 'Aktifkan izin di pengaturan sistem untuk menerima notifikasi.'}
              </Text>
            </View>
          </View>

          <View style={styles.row}>
            <Ionicons name="phone-portrait-outline" size={20} color={colors.text.secondary} />
            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>
                Perangkat: {registered === null ? 'Memeriksa...' : registered ? 'Terdaftar' : 'Belum terdaftar'}
              </Text>
              <Text style={styles.rowDesc}>
                {registered
                  ? 'Notifikasi dikirim ke perangkat ini saat status berubah.'
                  : 'Perangkat akan terdaftar otomatis setelah login dengan izin aktif.'}
              </Text>
            </View>
          </View>

          <Pressable
            testID="buka-pengaturan-notifikasi"
            onPress={() => void Linking.openSettings()}
            style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
            <Text style={styles.buttonLabel}>Buka pengaturan sistem</Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <Text style={styles.rowTitle}>Kapan notifikasi dikirim</Text>
          <Text style={styles.bullet}>- Pengajuan diverifikasi BAAK (menunggu tanda tangan pejabat berwenang)</Text>
          <Text style={styles.bullet}>- Dokumen selesai ditandatangani pejabat berwenang</Text>
          <Text style={styles.bullet}>- Pengajuan ditolak (oleh BAAK atau pejabat berwenang)</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (colors: typeof import('@/constants/theme').colors) =>
  StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.xxl, paddingBottom: spacing.xl6, flexGrow: 1 },
  heading: { ...typography.heading, color: colors.text.primary },
  sub: { fontSize: 13, color: colors.text.secondary, marginTop: spacing.sm },
  card: {
    marginTop: spacing.lg,
    padding: spacing.xl,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.md,
  },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  rowText: { flex: 1 },
  rowTitle: { fontSize: 14, fontWeight: '700', color: colors.text.primary },
  rowDesc: { fontSize: 12, color: colors.text.secondary, marginTop: 2 },
  bullet: { fontSize: 12, color: colors.text.secondary, marginTop: 4 },
  button: {
    marginTop: spacing.xs,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
  },
  pressed: { opacity: 0.85 },
  buttonLabel: { fontSize: 14, fontWeight: '700', color: colors.onBrand },
  });
