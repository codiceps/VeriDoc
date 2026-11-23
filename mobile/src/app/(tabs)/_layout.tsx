import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import { View } from 'react-native';

import { OfflineBanner } from '@/components/OfflineBanner';
import { useTheme } from '@/theme/ThemeProvider';

export default function TabsLayout() {
  const { colors } = useTheme();

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Banner offline hanya di grup (tabs), bukan di layar login.
          Safe area atas ditangani di dalam OfflineBanner.
          Pembungkus View flex:1 diperlukan agar banner dan <Tabs> membentuk
          kolom eksplisit; tanpa ini banner tak terlihat (bug H4). */}
      <OfflineBanner />
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.text.subtle,
          tabBarStyle: {
            backgroundColor: colors.surface,
            borderTopColor: colors.line,
          },
          sceneStyle: { backgroundColor: colors.background },
          headerShown: false,
        }}>
        <Tabs.Screen
          name="index"
          options={{
            title: 'Beranda',
            tabBarIcon: ({ color, size }) => <Ionicons name="home-outline" color={color as string} size={size} />,
          }}
        />
        <Tabs.Screen
          name="pengajuan"
          options={{
            // Path tetap /pengajuan (deep link & push); hanya label berubah.
            title: 'Riwayat',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="document-text-outline" color={color as string} size={size} />
            ),
          }}
        />
        <Tabs.Screen
          name="notifikasi"
          options={{
            // Keluar dari tab bar (href null — TabsScreenOptions dari
            // expo-router terpasang: `href?: Href | null`). Rute /notifikasi
            // tetap berfungsi; dibuka dari lonceng app bar.
            href: null,
            title: 'Notifikasi',
          }}
        />
        <Tabs.Screen
          name="profil"
          options={{
            title: 'Profil',
            tabBarIcon: ({ color, size }) => <Ionicons name="person-outline" color={color as string} size={size} />,
          }}
        />
      </Tabs>
    </View>
  );
}
