import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { JENIS_SURAT_LABELS, type ApplicationType } from '@/constants/applicationForm';
import {  radius, spacing, typography  } from '@/constants/theme';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * Layar sukses pengajuan (Task 11.1, perbaikan 1 poin 3).
 * Rute tersendiri agar tombol/gestur back Android dari layar ini TIDAK
 * kembali ke form yang sudah terkirim: router.replace menggantikan rute form,
 * sehingga back dari sukses langsung menuju landing /pengajuan.
 * ID & jenis surat diteruskan lewat parameter rute.
 */
export default function PengajuanSuksesScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const params = useLocalSearchParams<{ id?: string; jenis?: string }>();
  const jenis: ApplicationType | null =
    params.jenis === 'skl' || params.jenis === 'surat_aktif_kuliah' ? params.jenis : null;
  const hasId = typeof params.id === 'string' && params.id.length > 0;

  // "Lihat detail" memakai router.replace: rute sukses DIGANTI /pengajuan/<id>,
  // sehingga back dari detail mendarat di daftar /pengajuan (bukan form/sukses).
  // Stack sebelum: [.., /pengajuan, /pengajuan/baru, /pengajuan/sukses]
  // → setelah: [.., /pengajuan, /pengajuan/<id>] → back → /pengajuan (daftar).

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Text style={styles.icon}>✓</Text>
      <Text style={styles.title}>Pengajuan terkirim</Text>
      <Text style={styles.sub}>
        {jenis ? JENIS_SURAT_LABELS[jenis] : 'Pengajuan'} Anda sudah masuk dan menunggu verifikasi
        BAAK.
      </Text>
      <View style={styles.card}>
        <Text style={styles.idLabel}>ID Pengajuan</Text>
        <Text selectable style={styles.id}>
          {params.id ?? '-'}
        </Text>
      </View>
      <Pressable
        testID="buat-pengajuan-lain"
        style={({ pressed }) => [styles.buttonSecondary, pressed && styles.pressed]}
        onPress={() => router.replace('/pengajuan/baru')}>
        <Text style={styles.buttonSecondaryLabel}>Buat pengajuan lain</Text>
      </Pressable>
      {hasId ? (
        <Pressable
          testID="lihat-detail"
          style={({ pressed }) => [styles.buttonPrimary, pressed && styles.pressed]}
          onPress={() => router.replace(`/pengajuan/${params.id}` as never)}>
          <Text style={styles.buttonPrimaryLabel}>Lihat detail</Text>
        </Pressable>
      ) : null}
      <Pressable
        testID="ke-beranda"
        style={({ pressed }) => [styles.buttonPrimary, pressed && styles.pressed]}
        onPress={() => router.replace('/')}>
        <Text style={styles.buttonPrimaryLabel}>Ke Beranda</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const makeStyles = (colors: typeof import('@/constants/theme').colors) =>
  StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxl,
    backgroundColor: colors.background,
  },
  icon: { fontSize: 44, color: colors.primary, fontWeight: '800' },
  title: { ...typography.heading, color: colors.text.primary, marginTop: spacing.md },
  sub: { fontSize: 13, color: colors.text.secondary, textAlign: 'center', marginTop: spacing.sm },
  card: {
    marginTop: spacing.xxl,
    padding: spacing.xl,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignSelf: 'stretch',
    alignItems: 'center',
  },
  idLabel: { fontSize: 11, color: colors.text.subtle },
  id: { fontSize: 16, fontWeight: '700', color: colors.text.primary, marginTop: spacing.xs },
  buttonSecondary: {
    marginTop: spacing.xxl,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    paddingVertical: 13,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.sm,
    alignItems: 'center',
    alignSelf: 'stretch',
    minHeight: 46,
    justifyContent: 'center',
  },
  buttonPrimary: {
    marginTop: spacing.md,
    backgroundColor: colors.primary,
    paddingVertical: 13,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.sm,
    alignItems: 'center',
    alignSelf: 'stretch',
    minHeight: 46,
    justifyContent: 'center',
  },
  buttonSecondaryLabel: { color: colors.text.primary, fontWeight: '700', fontSize: 14 },
  buttonPrimaryLabel: { color: colors.surface, fontWeight: '700', fontSize: 14 },
  pressed: { opacity: 0.85 },
});
