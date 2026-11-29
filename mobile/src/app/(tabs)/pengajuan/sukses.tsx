import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { JENIS_SURAT_LABELS, type ApplicationType } from '@/constants/applicationForm';
import { spacing } from '@/constants/theme';
import { useMyDocuments } from '@/data/myDocumentsStore';
import { useTheme } from '@/theme/ThemeProvider';

export default function PengajuanSuksesScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const params = useLocalSearchParams<{ id?: string; jenis?: string }>();
  const jenis: ApplicationType | null =
    params.jenis === 'skl' || params.jenis === 'surat_aktif_kuliah' ? params.jenis : null;
  const hasId = typeof params.id === 'string' && params.id.length > 0;

  const { invalidate } = useMyDocuments();

  // Pengajuan baru terkirim: paksa daftar bersama dimuat ulang sekali.
  useEffect(() => {
    void invalidate();
  }, [invalidate]);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.content}>
        {/* Success Art Circle */}
        <View style={styles.successArt}>
          <Ionicons name="checkmark" size={36} color="#ffffff" />
        </View>

        <Text style={styles.title}>Permohonan Terkirim</Text>
        <Text style={styles.desc}>
          {jenis ? JENIS_SURAT_LABELS[jenis] : 'Permohonan'} Anda telah berhasil diajukan dan
          akan diverifikasi oleh BAAK.
        </Text>

        {/* Monospace Document ID box */}
        <View style={styles.idBox}>
          <Ionicons name="document-text-outline" size={14} color={colors.text.secondary} />
          <Text style={styles.idText}>
            Nomor: <Text style={styles.idBold}>{params.id ?? '-'}</Text>
          </Text>
        </View>

        {/* Action Buttons */}
        <View style={styles.actions}>
          {hasId ? (
            <Pressable
              testID="lihat-detail"
              style={({ pressed }) => [styles.btnPrimary, pressed && styles.pressed]}
              onPress={() => router.replace(`/pengajuan/${params.id}` as never)}>
              <Ionicons name="eye-outline" size={18} color={colors.onBrand} style={{ marginRight: 8 }} />
              <Text style={[styles.btnPrimaryText, { color: colors.onBrand }]}>Lihat Permohonan</Text>
            </Pressable>
          ) : null}

          <Pressable
            testID="buat-pengajuan-lain"
            style={({ pressed }) => [styles.btnOutline, pressed && styles.pressed]}
            onPress={() => router.replace('/pengajuan/baru')}>
            <Ionicons name="add-circle-outline" size={18} color={colors.text.primary} style={{ marginRight: 8 }} />
            <Text style={styles.btnOutlineText}>Ajukan Surat Lain</Text>
          </Pressable>

          <Pressable
            testID="ke-beranda"
            style={({ pressed }) => [styles.btnText, pressed && styles.pressed]}
            onPress={() => router.replace('/')}>
            <Text style={styles.btnTextLabel}>Kembali ke Beranda</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

const makeStyles = (colors: typeof import('@/constants/theme').colors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
      justifyContent: 'center',
    },
    content: {
      paddingHorizontal: spacing.xxl,
      alignItems: 'center',
    },
    successArt: {
      width: 76,
      height: 76,
      borderRadius: 38,
      backgroundColor: colors.ok,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.xl,
      shadowColor: colors.ok,
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.3,
      shadowRadius: 10,
      elevation: 6,
    },
    title: {
      fontSize: 22,
      fontWeight: '800',
      color: colors.text.primary,
      textAlign: 'center',
      letterSpacing: -0.3,
    },
    desc: {
      fontSize: 13.5,
      color: colors.text.secondary,
      textAlign: 'center',
      marginTop: 8,
      lineHeight: 20,
      maxWidth: 320,
    },
    idBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: spacing.xl,
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 10,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.line,
    },
    idText: {
      fontSize: 13,
      color: colors.text.secondary,
    },
    idBold: {
      fontWeight: '700',
      color: colors.text.primary,
      fontFamily: 'monospace',
    },
    actions: {
      marginTop: spacing.xl6,
      width: '100%',
      gap: 10,
    },
    btnPrimary: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      height: 48,
      borderRadius: 12,
      backgroundColor: colors.primary,
    },
    btnPrimaryText: {
      fontSize: 14,
      fontWeight: '700',
      color: '#ffffff',
    },
    btnOutline: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      height: 48,
      borderRadius: 12,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.line2,
    },
    btnOutlineText: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.text.primary,
    },
    btnText: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 10,
    },
    btnTextLabel: {
      fontSize: 13,
      color: colors.text.subtle,
      fontWeight: '500',
    },
    pressed: {
      opacity: 0.8,
    },
  });
