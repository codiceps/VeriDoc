/**
 * App bar VeriDoc: tombol notifikasi (dengan badge jumlah belum dibaca & popover
 * seperti di web) dan tombol tema di sisi kanan atas.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fonts, spacing } from '@/constants/theme';
import {
  formatNotifRelativeTime,
  useNotificationFeed,
  type AppNotification,
} from '@/notifications/notificationStore';
import { useTheme } from '@/theme/ThemeProvider';

type Props = { title?: string };

export function AppBar(_props: Props) {
  const { colors, isDark, toggleLightDark } = useTheme();
  const styles = makeStyles(colors);
  const insets = useSafeAreaInsets();
  const {
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
    clearNotifications,
  } = useNotificationFeed();

  const [notifOpen, setNotifOpen] = useState(false);

  const handlePressItem = (item: AppNotification) => {
    if (!item.read) markAsRead(item.id);
    setNotifOpen(false);
    router.push(`/pengajuan/${item.documentId}` as never);
  };

  const renderNotifItem = ({ item }: { item: AppNotification }) => {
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
            <Text style={styles.notifItemTitle} numberOfLines={2}>
              {item.title}
            </Text>
            {!item.read ? <View style={styles.unreadDot} /> : null}
          </View>
          <Text style={styles.notifItemMsg} numberOfLines={3}>
            {item.message}
          </Text>
          <Text style={styles.notifItemTime}>
            {formatNotifRelativeTime(item.timestamp)}
          </Text>
        </View>
      </Pressable>
    );
  };

  return (
    <>
      <View style={[styles.bar, { backgroundColor: colors.surface, borderBottomColor: colors.line }]}>
        <View style={styles.actions}>
          <Pressable
            testID="appbar-notifikasi"
            accessibilityLabel={`Notifikasi (${unreadCount} belum dibaca)`}
            onPress={() => setNotifOpen(true)}
            hitSlop={10}
            style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}>
            <Ionicons name="notifications-outline" size={21} color={colors.text.secondary} />
            {unreadCount > 0 ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>
                  {unreadCount > 9 ? '9+' : String(unreadCount)}
                </Text>
              </View>
            ) : null}
          </Pressable>
          <Pressable
            testID="appbar-tema"
            accessibilityLabel="Ganti tema"
            onPress={toggleLightDark}
            hitSlop={10}
            style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}>
            <Ionicons name={isDark ? 'sunny-outline' : 'moon-outline'} size={20} color={colors.text.secondary} />
          </Pressable>
        </View>
      </View>

      {/* Popover Notifikasi (paritas web MahasiswaLayout) */}
      <Modal
        visible={notifOpen}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setNotifOpen(false)}>
        <Pressable
          style={[styles.modalBackdrop, { paddingTop: insets.top + 56 }]}
          onPress={() => setNotifOpen(false)}>
          <Pressable style={styles.popoverCard} onPress={() => {}}>
            {/* Header */}
            <View style={styles.popoverHeader}>
              <View style={styles.popoverHeaderLeft}>
                <Text style={styles.popoverTitle}>Notifikasi</Text>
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
              ) : null}
            </View>

            {/* Daftar Notifikasi */}
            <FlatList
              data={notifications}
              keyExtractor={(item) => item.id}
              renderItem={renderNotifItem}
              style={styles.listScroll}
              ItemSeparatorComponent={() => <View style={styles.divider} />}
              ListEmptyComponent={
                <View style={styles.emptyBox}>
                  <View style={styles.emptyIconCircle}>
                    <Ionicons
                      name="notifications-outline"
                      size={22}
                      color={colors.text.subtle}
                    />
                  </View>
                  <Text style={styles.emptyTitle}>Belum ada notifikasi</Text>
                  <Text style={styles.emptyDesc}>
                    Pemberitahuan perubahan status permohonan surat akan muncul di sini.
                  </Text>
                </View>
              }
            />

            {/* Footer */}
            <View style={styles.popoverFooter}>
              <Pressable
                onPress={() => {
                  setNotifOpen(false);
                  router.push('/pengajuan' as never);
                }}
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
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const makeStyles = (colors: typeof import('@/constants/theme').colors) =>
  StyleSheet.create({
    bar: {
      minHeight: 52,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'flex-end',
      paddingHorizontal: spacing.xl,
      borderBottomWidth: StyleSheet.hairlineWidth,
    },
    actions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    iconBtn: {
      width: 38,
      height: 38,
      borderRadius: 19,
      alignItems: 'center',
      justifyContent: 'center',
    },
    badge: {
      position: 'absolute',
      top: 3,
      right: 1,
      minWidth: 18,
      height: 18,
      borderRadius: 9,
      backgroundColor: colors.err,
      paddingHorizontal: 4,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1.5,
      borderColor: colors.surface,
    },
    badgeText: {
      color: '#ffffff',
      fontSize: 9.5,
      lineHeight: 12,
      fontFamily: fonts.bold,
      includeFontPadding: false,
    },
    pressed: { opacity: 0.7 },
    modalBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(10, 18, 32, 0.35)',
      paddingHorizontal: 14,
      paddingBottom: 24,
      alignItems: 'center',
    },
    popoverCard: {
      width: '100%',
      maxWidth: 420,
      maxHeight: '78%',
      backgroundColor: colors.surface,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.line,
      overflow: 'hidden',
      shadowColor: '#0c2340',
      shadowOffset: { width: 0, height: 14 },
      shadowOpacity: 0.2,
      shadowRadius: 28,
      elevation: 14,
    },
    popoverHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 18,
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: colors.line,
    },
    popoverHeaderLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    popoverTitle: {
      fontSize: 15.5,
      lineHeight: 22,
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
    listScroll: {
      flexGrow: 0,
    },
    divider: {
      height: 1,
      backgroundColor: colors.line,
    },
    notifItem: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 12,
      paddingHorizontal: 18,
      paddingVertical: 14,
      backgroundColor: colors.surface,
    },
    notifIconBox: {
      width: 34,
      height: 34,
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
      fontSize: 13.5,
      lineHeight: 19,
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
      width: 46,
      height: 46,
      borderRadius: 14,
      backgroundColor: colors.surface3,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 12,
    },
    emptyTitle: {
      fontSize: 14.5,
      lineHeight: 20,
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
    popoverFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 18,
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
  });
