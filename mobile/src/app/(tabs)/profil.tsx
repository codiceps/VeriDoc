import Constants from 'expo-constants';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';

import { AppBar } from '@/components/AppBar';
import { useAuth } from '@/auth/AuthContext';
import { MOBILE_ROLE_ERROR_MESSAGE, isServerRejection, mapApiError } from '@/utils/apiError';
import {  spacing, radius, typography  } from '@/constants/theme';
import { useTheme } from '@/theme/ThemeProvider';

const ROLE_LABELS: Record<string, string> = {
  mahasiswa: 'Mahasiswa',
  baak: 'BAAK',
  kaprodi: 'Kaprodi',
};

function displayValue(value: string | null | undefined): string {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  return trimmed.length > 0 ? trimmed : '-';
}

export default function ProfilScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const { user, logout, refreshUser } = useAuth();
  const [refreshing, setRefreshing] = useState(false);
  const [logoutPending, setLogoutPending] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);

  const mountedRef = useRef(true);
  const refreshInFlightRef = useRef(false);
  const logoutInFlightRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const handleRefresh = useCallback(async () => {
    if (refreshInFlightRef.current) return;
    refreshInFlightRef.current = true;
    setRefreshing(true);

    try {
      await refreshUser();
      if (mountedRef.current) {
        setRefreshError(null);
      }
    } catch (err) {
      if (!mountedRef.current) return;

      if (isServerRejection(err)) {
        // Sesi ditangani AuthContext (session expired); tidak perlu pesan tambahan.
        setRefreshError(null);
      } else if (err instanceof Error && err.message === MOBILE_ROLE_ERROR_MESSAGE) {
        setRefreshError(MOBILE_ROLE_ERROR_MESSAGE);
      } else {
        setRefreshError(mapApiError(err));
      }
    } finally {
      refreshInFlightRef.current = false;
      if (mountedRef.current) {
        setRefreshing(false);
      }
    }
  }, [refreshUser]);

  const handleLogout = useCallback(async () => {
    if (logoutInFlightRef.current) return;
    logoutInFlightRef.current = true;
    setLogoutPending(true);

    try {
      await logout();
    } finally {
      logoutInFlightRef.current = false;
      if (mountedRef.current) {
        setLogoutPending(false);
      }
    }
  }, [logout]);

  const confirmLogout = useCallback(() => {
    if (logoutInFlightRef.current) return;
    Alert.alert('Keluar dari akun?', 'Anda akan keluar dari sesi ini.', [
      { text: 'Batal', style: 'cancel' },
      { text: 'Keluar', style: 'destructive', onPress: () => void handleLogout() },
    ]);
  }, [handleLogout]);

  const appVersion = Constants.expoConfig?.version ?? '-';

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <AppBar title="Profil" />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}>
      <Text style={styles.sub}>Data akun yang sedang masuk.</Text>

      {refreshError ? (
        <Text style={styles.errorText} testID="profil-refresh-error">
          {refreshError}
        </Text>
      ) : null}

      <View style={styles.card}>
        <InfoRow label="Nama" value={displayValue(user?.name)} />
        <InfoRow label="Email" value={displayValue(user?.email)} />
        <InfoRow label="Role" value={ROLE_LABELS[user?.role ?? ''] ?? '-'} />
      </View>

      <Text style={styles.hint}>Tarik ke bawah untuk memuat ulang data.</Text>

      <Pressable
        onPress={confirmLogout}
        disabled={logoutPending}
        style={({ pressed }) => [
          styles.button,
          styles.buttonDanger,
          pressed && styles.buttonPressed,
          logoutPending && styles.buttonDisabled,
        ]}>
        {logoutPending ? <ActivityIndicator color={colors.surface} /> : <Text style={styles.buttonLabel}>Keluar</Text>}
      </Pressable>

      <Text style={styles.version}>VeriDoc Mahasiswa v{appVersion}</Text>
    </ScrollView>
    </SafeAreaView>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue} selectable>
        {value}
      </Text>
    </View>
  );
}

const makeStyles = (colors: typeof import('@/constants/theme').colors) =>
  StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, paddingBottom: 48, backgroundColor: colors.background, flexGrow: 1 },
  heading: { ...typography.heading, color: colors.text.primary },
  sub: { fontSize: 13, color: colors.text.secondary, marginTop: spacing.sm },
  errorText: { marginTop: spacing.lg, fontSize: 13, color: colors.danger },
  card: {
    marginTop: spacing.xxl,
    padding: spacing.xl,
    borderRadius: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  row: { paddingVertical: 8 },
  rowLabel: { fontSize: 11, color: colors.text.subtle },
  rowValue: { fontSize: 15, color: colors.text.primary, fontWeight: '600', marginTop: 2 },
  hint: { marginTop: spacing.lg, ...typography.hint, color: colors.text.muted },
  button: {
    marginTop: spacing.xl,
    paddingVertical: 13,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
  },
  buttonDanger: { backgroundColor: colors.danger },
  buttonPressed: { opacity: 0.85 },
  buttonDisabled: { opacity: 0.5 },
  buttonLabel: { color: colors.surface, fontWeight: '700', fontSize: 14 },
  version: { marginTop: 'auto', paddingTop: spacing.xl6, textAlign: 'center', ...typography.hint, color: colors.text.muted },
});
