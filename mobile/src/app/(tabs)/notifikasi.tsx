import Ionicons from '@expo/vector-icons/Ionicons';
import * as Notifications from 'expo-notifications';
import { router, useFocusEffect } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useCallback, useEffect, useState } from 'react';
import {
  AppState,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { fonts, radius, spacing } from '@/constants/theme';
import {
  formatNotifRelativeTime,
  useNotificationFeed,
  type AppNotification,
} from '@/notifications/notificationStore';
import { useTheme } from '@/theme/ThemeProvider';

type PermissionState = 'unknown' | 'granted' | 'denied';

/**
 * Layar Notifikasi: menampilkan daftar notifikasi perubahan status permohonan
 * (paritas web) lengkap dengan Tandai dibaca & Bersihkan, sekaligus tetap
 * menyediakan status izin push perangkat & tombol pengaturan sistem.
 */
export default function NotifikasiScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const insets = useSafeAreaInsets();
  const {
    notifications,
    unreadCount,
    refreshing,
    refresh,
    markAsRead,
    markAllAsRead,
    clearNotifications,
  } = useNotificationFeed();

  const [permission, setPermission] = useState<PermissionState>('unknown');
  const [registered, setRegistered] = useState<boolean | null>(null);

  const readState = useCallback(async () => {
    try {
      const settings = await Notifications.getPermissionsAsync();
      setPermission(settings.granted ? 'granted' : 'denied');
    } catch {
      setPermission('unknown');
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void readState();
      const sub = AppState.addEventListener('change', (state) => {
        if (state === 'active') void readState();
      });
      return () => sub.remove();
    }, [readState]),
  );

  useEffect(() => {
    void (async () => {
      try {
        const token = await SecureStore.getItemAsync('veridoc_push_token');
        setRegistered(typeof token === 'string' && token.length > 0);
      } catch {
        setRegistered(null);
      }
    })();
  }, []);

  const handlePressItem = (item: AppNotification) => {
    if (!item.read) markAsRead(item.id);
    router.push(`/pengajuan/${item.documentId}` as never);
  };

  const permissionLabel =
    permission === 'granted' ? 'Diizinkan' : permission === 'denied' ? 'Tidak diizinkan' : 'Tidak diketahui';

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Header */}
      <View style={styles.topBar}>
        <Pressable
          hitSlop={10}
          onPress={() => router.back()}
          style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}>
          <Ionicons name="arrow-back" size={22} color={colors.text.primary} />
        </Pressable>
        <View style={styles.topBarTitleWrap}>
          <Text style={styles.heading}>Notifikasi</Text>
          {unreadCount > 0 ? (
            <View style={styles.counterPill}>
              <Text style={styles.counterPillText}>{unreadCount} baru</Text>
            </View>
          ) : null}
        </View>
        {unreadCount > 0 ? (
          <Pressable
            onPress={markAllAsRead}
            hitSlop={8}
            style={({ pressed }) => [pressed && styles.pressed]}>
            <Text style={styles.markReadText}>Tandai dibaca</Text>
          </Pressable>
        ) : (
          <View style={{ width: 24 }} />
        )}
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: 100 + insets.bottom }]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void refresh()}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }>
        {/* Daftar Notifikasi */}
        <View style={styles.feedCard}>
          {notifications.length === 0 ? (
            <View style={styles.emptyBox}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="notifications-outline" size={24} color={colors.text.subtle} />
              </View>
              <Text style={styles.emptyTitle}>Belum ada notifikasi</Text>
              <Text style={styles.emptyDesc}>
                Pemberitahuan perubahan status permohonan surat akan muncul di sini.
              </Text>
            </View>
          ) : (
            notifications.map((item, idx) => {
              const isSelesai = item.status === 'SELESAI';
              const isDitolak = item.status === 'DITOLAK';
              const iconBg = isSelesai
                ? colors.okSoft
                : isDitolak
                  ? colors.errSoft
                  : colors.infoSoft;
              const iconColor = isSelesai
                ? colors.ok
                : isDitolak
                  ? colors.err
                  : colors.info;
              const iconName = isSelesai
                ? 'checkmark'
                : isDitolak
                  ? 'close'
                  : 'time-outline';

              return (
                <View key={item.id}>
                  {idx > 0 ? <View style={styles.divider} /> : null}
                  <Pressable
                    onPress={() => handlePressItem(item)}
                    style={({ pressed }) => [
                      styles.notifItem,
                      !item.read && { backgroundColor: colors.surface2 },
                      pressed && { opacity: 0.8 },
                    ]}>
                    <View style={[styles.notifIconBox, { backgroundColor: iconBg }]}>
                      <Ionicons name={iconName} size={17} color={iconColor} />
                    </View>
                    <View style={styles.notifBody}>
                      <View style={styles.notifTitleRow}>
                        <Text style={styles.notifItemTitle}>{item.title}</Text>
                        {!item.read ? <View style={styles.unreadDot} /> : null}
                      </View>
                      <Text style={styles.notifItemMsg}>{item.message}</Text>
                      <Text style={styles.notifItemTime}>
                        {formatNotifRelativeTime(item.timestamp)}
                      </Text>
                    </View>
                  </Pressable>
                </View>
              );
            })
          )}

          <View style={styles.feedFooter}>
            <Pressable
              onPress={() => router.push('/pengajuan' as never)}
              hitSlop={8}
              style={({ pressed }) => [styles.footerAllBtn, pressed && styles.pressed]}>
              <Text style={styles.footerAllText}>Semua Permohonan</Text>
              <Ionicons name="chevron-forward" size={14} color={colors.primary} />
            </Pressable>
            {notifications.length > 0 ? (
              <Pressable
                onPress={clearNotifications}
                hitSlop={8}
                style={({ pressed }) => [pressed && styles.pressed]}>
                <Text style={styles.clearText}>Bersihkan</Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        {/* Status Push Perangkat */}
        <Text style={styles.sectionTitle}>PENGATURAN PUSH PERANGKAT</Text>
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
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (colors: typeof import('@/constants/theme').colors) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.background },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.lg,
      minHeight: 54,
      backgroundColor: colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.line,
      gap: 8,
    },
    backBtn: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
    },
    topBarTitleWrap: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    heading: {
      fontSize: 17,
      lineHeight: 23,
      fontFamily: fonts.bold,
      color: colors.text.primary,
      includeFontPadding: false,
    },
    counterPill: {
      backgroundColor: colors.primarySoft,
      paddingHorizontal: 9,
      paddingVertical: 3,
      borderRadius: 999,
    },
    counterPillText: {
      fontSize: 11.5,
      lineHeight: 15,
      fontFamily: fonts.bold,
      color: colors.primary,
      includeFontPadding: false,
    },
    markReadText: {
      fontSize: 12.5,
      lineHeight: 17,
      fontFamily: fonts.semibold,
      color: colors.primary,
      includeFontPadding: false,
    },
    content: {
      padding: spacing.xl,
      flexGrow: 1,
    },
    feedCard: {
      borderRadius: 18,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.line,
      overflow: 'hidden',
      marginBottom: spacing.xxl,
    },
    divider: {
      height: 1,
      backgroundColor: colors.line,
    },
    notifItem: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 12,
      paddingHorizontal: 16,
      paddingVertical: 14,
      backgroundColor: colors.surface,
    },
    notifIconBox: {
      width: 36,
      height: 36,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 2,
    },
    notifBody: {
      flex: 1,
      minWidth: 0,
    },
    notifTitleRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: 8,
      marginBottom: 3,
    },
    notifItemTitle: {
      flex: 1,
      fontSize: 14,
      lineHeight: 20,
      fontFamily: fonts.bold,
      color: colors.text.primary,
      includeFontPadding: false,
    },
    unreadDot: {
      width: 7,
      height: 7,
      borderRadius: 3.5,
      backgroundColor: colors.primary,
      marginTop: 6,
      flexShrink: 0,
    },
    notifItemMsg: {
      fontSize: 12.5,
      lineHeight: 18,
      fontFamily: fonts.regular,
      color: colors.text.secondary,
      includeFontPadding: false,
    },
    notifItemTime: {
      fontSize: 11.5,
      lineHeight: 16,
      fontFamily: fonts.medium,
      color: colors.text.subtle,
      marginTop: 5,
      includeFontPadding: false,
    },
    emptyBox: {
      alignItems: 'center',
      paddingVertical: 36,
      paddingHorizontal: 24,
    },
    emptyIconCircle: {
      width: 48,
      height: 48,
      borderRadius: 14,
      backgroundColor: colors.surface3,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 12,
    },
    emptyTitle: {
      fontSize: 15,
      lineHeight: 21,
      fontFamily: fonts.bold,
      color: colors.text.primary,
      marginBottom: 4,
      includeFontPadding: false,
    },
    emptyDesc: {
      fontSize: 12.5,
      lineHeight: 18,
      fontFamily: fonts.regular,
      color: colors.text.secondary,
      textAlign: 'center',
      includeFontPadding: false,
    },
    feedFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingVertical: 13,
      borderTopWidth: 1,
      borderTopColor: colors.line,
      backgroundColor: colors.surface2,
    },
    footerAllBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
    },
    footerAllText: {
      fontSize: 13,
      lineHeight: 18,
      fontFamily: fonts.semibold,
      color: colors.primary,
      includeFontPadding: false,
    },
    clearText: {
      fontSize: 12.5,
      lineHeight: 17,
      fontFamily: fonts.medium,
      color: colors.text.subtle,
      includeFontPadding: false,
    },
    sectionTitle: {
      fontSize: 11.5,
      lineHeight: 16,
      fontFamily: fonts.bold,
      color: colors.text.subtle,
      letterSpacing: 0.6,
      marginBottom: spacing.sm,
      marginLeft: 4,
      includeFontPadding: false,
    },
    card: {
      padding: spacing.xl,
      borderRadius: 16,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.line,
      gap: spacing.md,
    },
    row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
    rowText: { flex: 1 },
    rowTitle: {
      fontSize: 14,
      lineHeight: 20,
      fontFamily: fonts.bold,
      color: colors.text.primary,
      includeFontPadding: false,
    },
    rowDesc: {
      fontSize: 12.5,
      lineHeight: 18,
      fontFamily: fonts.regular,
      color: colors.text.secondary,
      marginTop: 2,
      includeFontPadding: false,
    },
    button: {
      marginTop: spacing.xs,
      paddingVertical: spacing.md,
      borderRadius: radius.md,
      backgroundColor: colors.primary,
      alignItems: 'center',
    },
    pressed: { opacity: 0.8 },
    buttonLabel: {
      fontSize: 14,
      lineHeight: 19,
      fontFamily: fonts.bold,
      color: colors.onBrand,
      includeFontPadding: false,
    },
  });
