import { useEffect, useState } from 'react';
import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import { StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, spacing } from '@/constants/theme';

const OFFLINE_MESSAGE = 'Tidak ada koneksi. Beberapa fitur tidak dapat digunakan.';

/**
 * Banner "tidak ada koneksi" untuk grup (tabs).
 * Hanya memakai `isConnected`: di Wi-Fi tanpa internet (backend di LAN),
 * `isInternetReachable` bisa memberi hasil yang salah.
 * Safe area atas dihormati agar teks tidak tertimpa status bar.
 */
export function OfflineBanner() {
  const insets = useSafeAreaInsets();
  const [isConnected, setIsConnected] = useState<boolean | null>(null);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state: NetInfoState) => {
      setIsConnected(state.isConnected);
    });
    return () => unsubscribe();
  }, []);

  if (isConnected !== false) {
    return null;
  }

  return <Text style={[styles.banner, { paddingTop: insets.top + spacing.sm }]}>{OFFLINE_MESSAGE}</Text>;
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: colors.banner.bg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.banner.border,
    color: colors.banner.text,
    fontSize: 12,
    fontWeight: '600',
    paddingBottom: spacing.sm,
    paddingHorizontal: spacing.xl,
    textAlign: 'center',
  },
});
