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

import { useAuth } from '@/auth/AuthContext';
import {
  GENERIC_ERROR_MESSAGE,
  MOBILE_ROLE_ERROR_MESSAGE,
  NETWORK_ERROR_MESSAGE,
  isNetworkError,
  isServerRejection,
} from '@/utils/apiError';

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

      if (isNetworkError(err)) {
        setRefreshError(NETWORK_ERROR_MESSAGE);
      } else if (isServerRejection(err)) {
        // Sesi ditangani AuthContext (session expired); tidak perlu pesan tambahan.
        setRefreshError(null);
      } else if (err instanceof Error && err.message === MOBILE_ROLE_ERROR_MESSAGE) {
        setRefreshError(MOBILE_ROLE_ERROR_MESSAGE);
      } else {
        setRefreshError(GENERIC_ERROR_MESSAGE);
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
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}>
      <Text style={styles.heading}>Profil</Text>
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
        {logoutPending ? <ActivityIndicator color="#ffffff" /> : <Text style={styles.buttonLabel}>Keluar</Text>}
      </Pressable>

      <Text style={styles.version}>VeriDoc Mahasiswa v{appVersion}</Text>
    </ScrollView>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue} selectable>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 48, backgroundColor: '#f8fafc', flexGrow: 1 },
  heading: { fontSize: 22, fontWeight: '800', color: '#0f172a' },
  sub: { fontSize: 13, color: '#475569', marginTop: 4 },
  errorText: { marginTop: 12, fontSize: 13, color: '#b91c1c' },
  card: {
    marginTop: 20,
    padding: 16,
    borderRadius: 10,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  row: { paddingVertical: 8 },
  rowLabel: { fontSize: 11, color: '#64748b' },
  rowValue: { fontSize: 15, color: '#0f172a', fontWeight: '600', marginTop: 2 },
  hint: { marginTop: 12, fontSize: 11, color: '#94a3b8' },
  button: {
    marginTop: 16,
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
  },
  buttonDanger: { backgroundColor: '#b91c1c' },
  buttonPressed: { opacity: 0.85 },
  buttonDisabled: { opacity: 0.5 },
  buttonLabel: { color: '#ffffff', fontWeight: '700', fontSize: 14 },
  version: { marginTop: 'auto', paddingTop: 24, textAlign: 'center', fontSize: 11, color: '#94a3b8' },
});
