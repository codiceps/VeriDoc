import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { type ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider, useAuth } from '@/auth/AuthContext';
import { SessionErrorView, SessionLoadingView } from '@/components/SessionStateViews';
import { MyDocumentsProvider } from '@/data/myDocumentsStore';
import { NotificationGateway } from '@/notifications/notificationGateway';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';

declare const __DEV__: boolean;

/**
 * StatusBar mengikuti PILIHAN tema (bukan hanya sistem): ikon terang saat
 * gelap, ikon gelap saat terang. Di dalam ThemeProvider agar selalu sinkron.
 */
function ThemedStatusBar() {
  const { isDark } = useTheme();
  return <StatusBar style={isDark ? 'light' : 'dark'} />;
}

export default function RootLayout() {
  return (
    // ThemeProvider paling luar (13.5a-fix2): membungkus SEMUA cabang —
    // loading/error bootstrap, navigator, gateway — sehingga useTheme valid
    // di mana pun (crash terjadi sebelumnya karena SessionLoadingView di
    // luar provider).
    <ThemeProvider>
      <SafeAreaProvider>
        <AuthProvider>
          <AuthScopedProviders>
            <RootWithGateway />
          </AuthScopedProviders>
        </AuthProvider>
        <ThemedStatusBar />
      </SafeAreaProvider>
    </ThemeProvider>
  );
}

/**
 * Cache daftar dokumen dibersihkan saat sesi berakhir: `key={status}`
 * me-remount MyDocumentsProvider ketika status auth berubah (termasuk
 * resetToGuest di src/auth/), tanpa setState di efek dan tanpa mengubah
 * src/auth/.
 */
function AuthScopedProviders({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  return <MyDocumentsProvider key={status}>{children}</MyDocumentsProvider>;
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
