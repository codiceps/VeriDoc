import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Tabs, usePathname } from 'expo-router';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { OfflineBanner } from '@/components/OfflineBanner';
import { fonts } from '@/constants/theme';
import { useTheme } from '@/theme/ThemeProvider';

type VisibleTabName = 'index' | 'pengajuan' | 'cari' | 'profil';
type TabIconName = ComponentProps<typeof Ionicons>['name'];
type TabBarRenderProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const TAB_CONFIG: Record<
  VisibleTabName,
  { label: string; icon: TabIconName; iconFocused: TabIconName }
> = {
  index: { label: 'Beranda', icon: 'home-outline', iconFocused: 'home' },
  pengajuan: { label: 'Riwayat', icon: 'list-outline', iconFocused: 'list' },
  cari: { label: 'Cari', icon: 'search-outline', iconFocused: 'search' },
  profil: { label: 'Profil', icon: 'person-outline', iconFocused: 'person' },
};

function MatchaTabBar({
  state,
  emitter,
  navigateToTab,
  hideChrome,
  bottomInset,
}: TabBarRenderProps & { hideChrome: boolean; bottomInset: number }) {
  const { colors, isDark } = useTheme();
  const styles = makeStyles(colors);

  if (hideChrome) return null;

  const renderTabButton = (routeName: VisibleTabName) => {
    const routeIndex = state.routes.findIndex((r) => r.name === routeName);
    if (routeIndex === -1) return null;

    const route = state.routes[routeIndex];
    const isFocused = state.index === routeIndex;
    const cfg = TAB_CONFIG[routeName];
    const tint = isFocused ? colors.primary : colors.text.subtle;

    const onPress = () => {
      const event = emitter.emit({
        type: 'tabPress',
        target: route.key,
        canPreventDefault: true,
      });
      if (!isFocused && !event.defaultPrevented) {
        navigateToTab(route.key);
      }
    };

    const onLongPress = () => {
      emitter.emit({
        type: 'tabLongPress',
        target: route.key,
      });
    };

    return (
      <Pressable
        key={route.key}
        accessibilityRole="button"
        accessibilityState={isFocused ? { selected: true } : {}}
        accessibilityLabel={cfg.label}
        onPress={onPress}
        onLongPress={onLongPress}
        style={({ pressed }) => [styles.navItem, pressed && styles.navItemPressed]}>
        <Ionicons
          name={isFocused ? cfg.iconFocused : cfg.icon}
          size={22}
          color={tint}
        />
        <Text style={[styles.navLabel, { color: tint }]} numberOfLines={1}>
          {cfg.label}
        </Text>
      </Pressable>
    );
  };

  return (
    <View style={[styles.tabBar, { height: 64 + bottomInset, paddingBottom: bottomInset }]}>
      {renderTabButton('index')}
      {renderTabButton('pengajuan')}

      {/* Slot tengah: Tombol Scan QR (menggantikan tombol +) */}
      <View style={styles.fabSlot}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Scan QR Code"
          testID="bottom-nav-scan-qr"
          onPress={() => router.push('/scan-qr' as never)}
          style={({ pressed }) => [
            styles.fabBtn,
            { backgroundColor: isDark ? colors.primary : colors.avatar },
            pressed && styles.fabPressed,
          ]}>
          <Ionicons name="scan-outline" size={26} color={colors.onBrand} />
        </Pressable>
        <Text style={[styles.fabLabel, { color: colors.primary }]} numberOfLines={1}>
          Scan
        </Text>
      </View>

      {renderTabButton('cari')}
      {renderTabButton('profil')}
    </View>
  );
}

export default function TabsLayout() {
  const { colors } = useTheme();
  const pathname = usePathname();
  // Tab bar + tombol Scan disembunyikan di layar wizard penuh (tanpa rute baru).
  const hideChrome =
    pathname === '/pengajuan/baru' || pathname === '/pengajuan/sukses';
  // Inset bawah: navigasi 3 tombol (gesture nav ~16px, 3-button ~48px).
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, 8);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <OfflineBanner />
      <Tabs
        tabBar={(props) => (
          <MatchaTabBar {...props} hideChrome={hideChrome} bottomInset={bottomInset} />
        )}
        screenOptions={{
          sceneStyle: { backgroundColor: colors.background },
          headerShown: false,
        }}>
        <Tabs.Screen name="index" options={{ title: 'Beranda' }} />
        <Tabs.Screen name="pengajuan" options={{ title: 'Riwayat' }} />
        <Tabs.Screen name="cari" options={{ title: 'Cari' }} />
        <Tabs.Screen name="profil" options={{ title: 'Profil' }} />
        <Tabs.Screen
          name="notifikasi"
          options={{
            href: null,
            title: 'Notifikasi',
          }}
        />
      </Tabs>
    </View>
  );
}

const makeStyles = (colors: typeof import('@/constants/theme').colors) =>
  StyleSheet.create({
    tabBar: {
      flexDirection: 'row',
      alignItems: 'stretch',
      backgroundColor: colors.surface,
      borderTopColor: colors.line,
      borderTopWidth: 1,
      overflow: 'visible',
    },
    navItem: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 3,
      paddingTop: 6,
    },
    navItemPressed: {
      backgroundColor: colors.surface2,
    },
    navLabel: {
      fontSize: 10.5,
      lineHeight: 14,
      fontFamily: fonts.semibold,
      includeFontPadding: false,
    },
    fabSlot: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'flex-end',
      paddingBottom: 6,
      overflow: 'visible',
    },
    fabBtn: {
      position: 'absolute',
      top: -30,
      width: 62,
      height: 62,
      borderRadius: 21,
      borderWidth: 5,
      borderColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: colors.primaryDeep,
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.28,
      shadowRadius: 12,
      elevation: 8,
    },
    fabPressed: {
      transform: [{ scale: 0.92 }],
      opacity: 0.9,
    },
    fabLabel: {
      fontSize: 10.5,
      lineHeight: 14,
      fontFamily: fonts.semibold,
      includeFontPadding: false,
    },
  });
