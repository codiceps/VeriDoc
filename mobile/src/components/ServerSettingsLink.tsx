import { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { ServerSettingsSheet } from '@/components/ServerSettingsSheet';
import { spacing } from '@/constants/theme';
import { useTheme } from '@/theme/ThemeProvider';

type Props = {
  /** Dipanggil setelah alamat berubah (Simpan/Reset). */
  onChanged?: () => void;
  /** Teks tautan (opsional). */
  label?: string;
  /** Warna teks tautan opsional (mis. di atas latar gelap). */
  color?: string;
};

/** Tautan kecil pembuka modal "Pengaturan server" (Task 13.7). */
export function ServerSettingsLink({ onChanged, label = 'Pengaturan server', color }: Props) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.link, pressed && styles.pressed]}
        accessibilityRole="button"
        testID="buka-pengaturan-server">
        <Text style={[styles.label, { color: color ?? colors.primary }]}>{label}</Text>
      </Pressable>
      {open ? (
        <ServerSettingsSheet
          visible
          onClose={() => setOpen(false)}
          onChanged={onChanged}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  link: { marginTop: spacing.lg, alignSelf: 'center', paddingVertical: 6, paddingHorizontal: 8 },
  pressed: { opacity: 0.7 },
  label: { fontSize: 13, fontWeight: '700' },
});
