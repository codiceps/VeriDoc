import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { EmptyView } from '@/components/EmptyView';
import { colors, radius, spacing } from '@/constants/theme';

/**
 * Landing tab Pengajuan (Task 11.1): masih kosong, menjadi daftar pengajuan
 * di Task 11.2. Tombol menuju form pengajuan di /pengajuan/baru.
 */
export default function PengajuanLandingScreen() {
  const router = useRouter();

  return (
    <View style={styles.container}>
      <EmptyView
        icon="document-text-outline"
        message="Belum ada pengajuan"
        description="Ajukan surat aktif kuliah atau surat keterangan lulus dengan menekan tombol di bawah."
      />
      <View style={styles.footer}>
        <Pressable
          testID="buat-pengajuan-baru"
          onPress={() => router.push('/pengajuan/baru')}
          style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}>
          <Text style={styles.buttonLabel}>Buat pengajuan baru</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  footer: { padding: spacing.xl, paddingBottom: spacing.xxl },
  button: {
    backgroundColor: colors.primary,
    paddingVertical: 13,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
  },
  buttonPressed: { opacity: 0.85 },
  buttonLabel: { color: colors.surface, fontWeight: '700', fontSize: 14 },
});
