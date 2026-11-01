import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider, useAuth } from '@/auth/AuthContext';
import { SessionErrorView, SessionLoadingView } from '@/components/SessionStateViews';

declare const __DEV__: boolean;

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <RootNavigator />
      </AuthProvider>
      <StatusBar style="auto" />
    </SafeAreaProvider>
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
      <Stack.Protected guard={status === 'unauthenticated'} redirectTo="/login">
        <Stack.Screen name="(auth)" />
      </Stack.Protected>

      <Stack.Protected guard={status === 'authenticated'} redirectTo="/">
        <Stack.Screen name="(tabs)" />
      </Stack.Protected>

      <Stack.Protected guard={__DEV__} redirectTo="/">
        <Stack.Screen name="dev" options={{ headerShown: true, title: 'Uji API (dev)' }} />
      </Stack.Protected>
    </Stack>
  );
}
