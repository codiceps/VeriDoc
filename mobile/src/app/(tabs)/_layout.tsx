import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { View } from 'react-native';

import { OfflineBanner } from '@/components/OfflineBanner';
import { colors } from '@/constants/theme';

export default function TabsLayout() {
  return (
    <View style={{ flex: 1 }}>
      {/* Banner offline hanya di grup (tabs), bukan di layar login.
          Safe area atas ditangani di dalam OfflineBanner.
          Pembungkus View flex:1 diperlukan agar banner dan <Tabs> membentuk
          kolom eksplisit; tanpa ini banner tak terlihat (bug H4). */}
      <OfflineBanner />
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.text.subtle,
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
            title: 'Pengajuan',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="document-text-outline" color={color as string} size={size} />
            ),
          }}
        />
        <Tabs.Screen
          name="notifikasi"
          options={{
            title: 'Notifikasi',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="notifications-outline" color={color as string} size={size} />
            ),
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
