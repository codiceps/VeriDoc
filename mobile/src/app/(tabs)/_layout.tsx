import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Tabs, usePathname } from 'expo-router';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { OfflineBanner } from '@/components/OfflineBanner';
import { useTheme } from '@/theme/ThemeProvider';

export default function TabsLayout() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const pathname = usePathname();
  // Tab bar + tombol + disembunyikan di layar wizard penuh (tanpa rute baru).
  const hideChrome =
    pathname === '/pengajuan/baru' || pathname === '/pengajuan/sukses';
  // Inset bawah: navigasi 3 tombol (gesture nav ~16px, 3-button ~48px).
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, 8);
  const tabBarHeight = 64 + bottomInset;


  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <OfflineBanner />
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.text.subtle,
          tabBarLabelStyle: {
            fontSize: 10,
            fontWeight: '600',
            marginTop: -2,
            marginBottom: Platform.OS === 'ios' ? 0 : 4,
          },
          tabBarStyle: [
            {
              backgroundColor: colors.surface,
              borderTopColor: colors.line,
              borderTopWidth: StyleSheet.hairlineWidth,
              height: tabBarHeight,
              paddingTop: 8,
              paddingBottom: bottomInset,
            },
            hideChrome && { display: 'none' },
          ],
          sceneStyle: { backgroundColor: colors.background },
          headerShown: false,
        }}>
        <Tabs.Screen
          name="index"
          options={{
            title: 'Beranda',
            tabBarIcon: ({ color, focused }) => (
              <Ionicons name={focused ? 'home' : 'home-outline'} color={color as string} size={22} />
            ),
          }}
        />
        <Tabs.Screen
          name="pengajuan"
          options={{
            title: 'Riwayat',
            tabBarIcon: ({ color, focused }) => (
              <Ionicons
                name={focused ? 'document-text' : 'document-text-outline'}
                color={color as string}
                size={22}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="cari"
          options={{
            title: 'Cari',
            tabBarIcon: ({ color, focused }) => (
              <Ionicons name={focused ? 'search' : 'search-outline'} color={color as string} size={22} />
            ),
          }}
        />
        <Tabs.Screen
          name="profil"
          options={{
            title: 'Profil',
            tabBarIcon: ({ color, focused }) => (
              <Ionicons name={focused ? 'person' : 'person-outline'} color={color as string} size={22} />
            ),
          }}
        />
        <Tabs.Screen
          name="notifikasi"
          options={{
            href: null,
            title: 'Notifikasi',
          }}
        />
      </Tabs>

      {/* Tombol + tanpa rute tiruan: rute /fab dihapus sehingga tidak bisa
          dibuka lewat deep link. Ditempatkan sebagai overlay agar nav bawah
          tetap punya tombol tengah. Disembunyikan di wizard penuh. */}
      {!hideChrome ? (
        <Pressable
          accessibilityLabel="Ajukan surat baru"
          testID="bottom-nav-fab"
          onPress={() => router.push('/pengajuan/baru' as never)}
          style={({ pressed }) => [
            styles.fabBtn,
            { backgroundColor: colors.primary, bottom: bottomInset + 10 },
            pressed && styles.fabPressed,
          ]}>
          <Ionicons name="add" size={30} color="#ffffff" />
        </Pressable>
      ) : null}
    </View>
  );
}

const makeStyles = (colors: typeof import('@/constants/theme').colors) =>
  StyleSheet.create({
    fabBtn: {
      position: 'absolute',
      left: '50%',
      marginLeft: -28,
      width: 56,
      height: 56,
      borderRadius: 28,
      alignItems: 'center',
      justifyContent: 'center',
      elevation: 8,
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.4,
      shadowRadius: 10,
    },
    fabPressed: {
      transform: [{ scale: 0.9 }],
      opacity: 0.85,
    },
  });
