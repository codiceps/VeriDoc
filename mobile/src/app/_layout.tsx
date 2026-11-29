import Ionicons from '@expo/vector-icons/Ionicons';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import {
  SafeAreaProvider,
  initialWindowMetrics,
} from 'react-native-safe-area-context';

import { AuthProvider, useAuth } from '@/auth/AuthContext';
import { DialogProvider } from '@/components/AppDialog';
import { SessionErrorView, SessionLoadingView } from '@/components/SessionStateViews';
import { AuthCacheReset } from '@/data/myDocumentsStore';
import { NotificationGateway } from '@/notifications/notificationGateway';
import { NotificationProvider } from '@/notifications/notificationStore';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';

declare const __DEV__: boolean;

// Tahan splash sampai font ikon siap (13.10) agar frame pertama tidak menampilkan
// ikon kosong. Aman bila sudah auto-hide: promise ditolak dan diabaikan.
void SplashScreen.preventAutoHideAsync().catch(() => {});

/** Batas tunggu font; lewat ini tampilan tetap dirender walau font belum siap. */
const FONT_GATE_TIMEOUT_MS = 3000;

/**
 * StatusBar mengikuti PILIHAN tema (bukan hanya sistem): ikon terang saat
 * gelap, ikon gelap saat terang. Di dalam ThemeProvider agar selalu sinkron.
 */
function ThemedStatusBar() {
  const { isDark } = useTheme();
  return <StatusBar style={isDark ? 'light' : 'dark'} />;
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    ...Ionicons.font,
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });
  const [fontGateTimedOut, setFontGateTimedOut] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setFontGateTimedOut(true), FONT_GATE_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, []);

  const displayReady = fontsLoaded || !!fontError || fontGateTimedOut;

  useEffect(() => {
    if (displayReady) void SplashScreen.hideAsync().catch(() => {});
  }, [displayReady]);

  return (
    // ThemeProvider paling luar (13.5a-fix2): membungkus SEMUA cabang —
    // loading/error bootstrap, navigator, gateway — sehingga useTheme valid
    // di mana pun (crash terjadi sebelumnya karena SessionLoadingView di
    // luar provider).
    <ThemeProvider>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <DialogProvider>
          <AuthProvider>
            <NotificationProvider>
              <RootWithGateway />
              <AuthCacheReset />
            </NotificationProvider>
          </AuthProvider>
        </DialogProvider>
        <ThemedStatusBar />
      </SafeAreaProvider>
    </ThemeProvider>
  );
}

/**
 * Guard rute. Layar yang guard-nya false tidak terdaftar di navigator, sehingga
 * deep link ke rute terproteksi otomatis dialihkan ke `redirectTo`.
 * Tidak ada logika bisnis di sini selain pemetaan status auth ke navigator.
 */
function RootNavigator() {
  const { status, bootstrapError, retryBootstrap } = useAuth();

  if (status === 'loading') {
    return <SessionLoadingView />;
  }

  if (bootstrapError) {
    return <SessionErrorView message={bootstrapError} onRetry={retryBootstrap} />;
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={status === 'unauthenticated'} redirectTo="/">
        <Stack.Screen name="(auth)" />
      </Stack.Protected>

      <Stack.Protected guard={status === 'authenticated'} redirectTo="/login">
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="scan-qr" options={{ headerShown: false }} />
      </Stack.Protected>

      <Stack.Protected guard={__DEV__} redirectTo="/">
        <Stack.Screen name="dev" options={{ headerShown: true, title: 'Uji API (dev)' }} />
      </Stack.Protected>
    </Stack>
  );
}

/**
 * Gateway push (Task 12.1B): null component, dipasang di dalam tree navigator
 * agar useAuth valid dan ketukan saat belum login bisa menunggu status berubah
 * tanpa bentrok dengan Stack.Protected.
 */
function RootWithGateway() {
  return (
    <>
      <RootNavigator />
      <NotificationGateway />
    </>
  );
}
