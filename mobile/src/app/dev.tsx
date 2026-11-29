import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Redirect } from 'expo-router';

import NetInfo, { useNetInfo } from '@react-native-community/netinfo';
import { getRefreshCallCount, resetRefreshCallCount, setDebugLogger } from '@/api/client';
import { login, me } from '@/api/auth';
import { clearAccessToken } from '@/auth/tokenStorage';
import { EmptyView } from '@/components/EmptyView';
import { ErrorView } from '@/components/ErrorView';
import { LoadingView } from '@/components/LoadingView';
import { LogView, type LogEntry } from '@/components/LogView';
import { OfflineBanner } from '@/components/OfflineBanner';
import {
  API_URL_MISSING_MESSAGE,
  getApiBaseUrl,
  isApiUrlConfigured,
  loadApiUrl,
} from '@/api/config';
import { redactToken } from '@/utils/redact';

declare const __DEV__: boolean;

function formatClock(date: Date): string {
  return date.toLocaleTimeString('id-ID', { hour12: false });
}

type NetInfoSnapshot = {
  isConnected: string;
  type: string;
  isInternetReachable: string;
};

function snapshotOf(state: { isConnected: unknown; type: unknown; isInternetReachable: unknown }): NetInfoSnapshot {
  return {
    isConnected: String(state.isConnected),
    type: String(state.type),
    isInternetReachable: String(state.isInternetReachable),
  };
}

/** Diagnostik NetInfo: listener manual vs hook resmi vs fetch/refresh langsung. */
function NetInfoDiagnosticPanel() {
  const [listenerSnapshot, setListenerSnapshot] = useState<NetInfoSnapshot>({
    isConnected: '(menunggu)',
    type: '(menunggu)',
    isInternetReachable: '(menunggu)',
  });
  const [listenerEventCount, setListenerEventCount] = useState(0);
  const [listenerLastAt, setListenerLastAt] = useState<string>('—');
  const [fetchResult, setFetchResult] = useState<string>('belum dijalankan');
  const [refreshResult, setRefreshResult] = useState<string>('belum dijalankan');
  const netInfoHook = useNetInfo();

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      setListenerSnapshot(snapshotOf(state));
      setListenerEventCount((n) => n + 1);
      setListenerLastAt(formatClock(new Date()));
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    let cancelled = false;
    NetInfo.fetch()
      .then((state) => {
        if (cancelled) return;
        const snap = snapshotOf(state);
        setFetchResult(`isConnected=${snap.isConnected}, type=${snap.type}`);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setFetchResult(`GAGAL: ${err instanceof Error ? err.message : String(err)}`);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleRefresh = useCallback(() => {
    NetInfo.refresh()
      .then((state) => {
        const snap = snapshotOf(state);
        setRefreshResult(`${formatClock(new Date())} — isConnected=${snap.isConnected}, type=${snap.type}`);
      })
      .catch((err: unknown) => {
        setRefreshResult(`GAGAL: ${err instanceof Error ? err.message : String(err)}`);
      });
  }, []);

  return (
    <View style={styles.netInfoCard}>
      <Text style={styles.netInfoTitle}>Status jaringan (NetInfo asli)</Text>

      <Text style={styles.netInfoLine}>
        {`Listener manual : isConnected=${listenerSnapshot.isConnected}, type=${listenerSnapshot.type}, isInternetReachable=${listenerSnapshot.isInternetReachable}`}
      </Text>
      <Text style={styles.netInfoLine}>
        {`Jumlah event diterima: ${listenerEventCount}, terakhir: ${listenerLastAt}`}
      </Text>

      <Text style={styles.netInfoLine}>
        {`Hook useNetInfo : isConnected=${String(netInfoHook.isConnected)}, type=${String(netInfoHook.type)}`}
      </Text>

      <Text style={styles.netInfoLine}>{`NetInfo.fetch() saat layar dibuka: ${fetchResult}`}</Text>

      <View style={styles.row}>
        <Button label="Baca ulang (NetInfo.refresh)" onPress={handleRefresh} />
      </View>
      <Text style={styles.netInfoLine}>{`Baca ulang: ${refreshResult}`}</Text>
    </View>
  );
}

/**
 * Layar uji API dari Sprint 9. Tidak ada tautan dari alur normal; hanya bisa
 * dibuka lewat rute /dev, dan hanya pada build development (`__DEV__`).
 * Login di sini memakai api/auth langsung sehingga TIDAK memperbarui AuthContext.
 */
export default function DevScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [entries, setEntries] = useState<LogEntry[]>([]);
  const [lastResult, setLastResult] = useState('—');
  const [busy, setBusy] = useState(false);
  const [refreshCount, setRefreshCount] = useState(getRefreshCallCount());
  const [showLoadingView, setShowLoadingView] = useState(false);
  const [errorRetryCount, setErrorRetryCount] = useState(0);
  const [showErrorView, setShowErrorView] = useState(false);
  const [showEmptyView, setShowEmptyView] = useState(false);
  const [simulateOffline, setSimulateOffline] = useState(false);

  const addLog = useCallback((text: string) => {
    setEntries((prev) => [
      ...prev,
      {
        id: prev.length + 1,
        time: new Date().toLocaleTimeString('id-ID', { hour12: false }),
        text,
      },
    ]);
    setRefreshCount(getRefreshCallCount());
  }, []);

  useEffect(() => {
    setDebugLogger(addLog);
    void loadApiUrl();
    return () => {
      setDebugLogger(null);
    };
  }, [addLog]);

  const run = useCallback(
    async (label: string, action: () => Promise<void>) => {
      if (!isApiUrlConfigured()) {
        addLog(`!! ${API_URL_MISSING_MESSAGE}`);
        return;
      }
      setBusy(true);
      addLog(`== ${label} ==`);
      try {
        await action();
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        addLog(`!! ${label} gagal: ${message}`);
        setLastResult(message);
      } finally {
        setBusy(false);
        setRefreshCount(getRefreshCallCount());
      }
    },
    [addLog],
  );

  const handleLogin = () =>
    run('LOGIN', async () => {
      const result = await login(email.trim(), password);
      addLog(`login OK sebagai ${result.user.email} (role ${result.user.role})`);
      addLog(`access token di memori: ${redactToken(result.accessToken)}`);
      addLog(`refresh token di SecureStore: ${redactToken(result.refreshToken)}`);
      setLastResult(JSON.stringify(result.user, null, 2));
    });

  const handleMe = () =>
    run('GET /auth/me', async () => {
      const user = await me();
      addLog(`/me OK: ${user.email} (role ${user.role})`);
      setLastResult(JSON.stringify(user, null, 2));
    });

  const handleClearAccessToken = () => {
    clearAccessToken();
    addLog('access token di memori dihapus (simulasi kedaluwarsa)');
    setRefreshCount(getRefreshCallCount());
  };

  const handleParallelMe = () =>
    run('GET /auth/me 3x PARALEL', async () => {
      resetRefreshCallCount();
      setRefreshCount(0);
      addLog('refresh counter di-reset ke 0');

      const results = await Promise.all([me(), me(), me()]);
      addLog(`3x /me selesai: ${results.map((u) => u.email).join(', ')}`);
      addLog(`refresh counter setelah 3x paralel: ${getRefreshCallCount()}`);
      setLastResult(JSON.stringify(results.map((u) => u.email), null, 2));
    });

  const handleClearLog = () => {
    setEntries([]);
    setLastResult('—');
    resetRefreshCallCount();
    setRefreshCount(0);
  };

  if (!__DEV__) {
    return <Redirect href="/" />;
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={styles.flex} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.heading}>Uji API VeriDoc</Text>
        <Text style={styles.sub}>Base URL: {isApiUrlConfigured() ? getApiBaseUrl() : '(belum diisi)'}</Text>
        {!isApiUrlConfigured() ? <Text style={styles.warning}>{API_URL_MISSING_MESSAGE}</Text> : null}
        <Text style={styles.meta}>Panggilan refresh sejak reset: {refreshCount}</Text>

        <TextInput
          style={styles.input}
          placeholder="email mahasiswa"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
        />
        <TextInput
          style={styles.input}
          placeholder="password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoCapitalize="none"
        />

        <View style={styles.row}>
          <Button label="Login" onPress={handleLogin} disabled={busy} />
          <Button label="Panggil /me" onPress={handleMe} disabled={busy} />
        </View>
        <Button
          label="Hapus access token (simulasi kedaluwarsa)"
          onPress={handleClearAccessToken}
          disabled={busy}
          tone="warning"
        />
        <Button
          label="Panggil /me 3x paralel (reset counter)"
          onPress={handleParallelMe}
          disabled={busy}
          tone="warning"
        />
        <Button label="Bersihkan log + counter" onPress={handleClearLog} disabled={busy} tone="muted" />

        {busy ? <ActivityIndicator style={styles.spinner} /> : null}

        <Text style={styles.resultTitle}>Status jaringan (NetInfo asli)</Text>
        <NetInfoDiagnosticPanel />

        <Text style={styles.resultTitle}>Komponen state</Text>
        <View style={styles.row}>
          <Button
            label={showLoadingView ? 'Sembunyikan Loading' : 'Lihat Loading'}
            onPress={() => setShowLoadingView((v) => !v)}
            disabled={busy}
          />
          <Button
            label={showEmptyView ? 'Sembunyikan Empty' : 'Lihat Empty'}
            onPress={() => setShowEmptyView((v) => !v)}
            disabled={busy}
          />
        </View>
        <Button
          label={showErrorView ? 'Sembunyikan Error' : 'Lihat Error (hitung coba lagi)'}
          onPress={() => setShowErrorView((v) => !v)}
          disabled={busy}
          tone="warning"
        />
        <Button
          label={simulateOffline ? 'Matikan simulasi offline' : 'Nyalakan simulasi offline (banner)'}
          onPress={() => setSimulateOffline((v) => !v)}
          disabled={busy}
          tone="warning"
        />
        {simulateOffline ? (
          <Text style={styles.meta}>
            Banner di bawah adalah pratinjau lokal. Banner sungguhan tampil di grup (tabs) saat
            perangkat benar-benar offline (deteksi NetInfo, properti isConnected).
          </Text>
        ) : null}
        {simulateOffline ? <OfflineBanner /> : null}
        {showLoadingView ? <LoadingView message="Contoh memuat data…" /> : null}
        {showErrorView ? (
          <ErrorView
            message="Contoh pesan error dari server."
            title="Terjadi kesalahan"
            onRetry={() => setErrorRetryCount((n) => n + 1)}
          />
        ) : null}
        {showErrorView ? <Text style={styles.meta}>Tombol Coba lagi ditekan: {errorRetryCount}x</Text> : null}
        {showEmptyView ? <EmptyView message="Belum ada data" description="Contoh tampilan kosong" /> : null}

        <Text style={styles.resultTitle}>Hasil terakhir</Text>
        <Text style={styles.result} selectable>
          {lastResult}
        </Text>

        <LogView entries={entries} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

type ButtonProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  tone?: 'primary' | 'warning' | 'muted';
};

function Button({ label, onPress, disabled, tone = 'primary' }: ButtonProps) {
  const toneStyle =
    tone === 'warning' ? styles.buttonWarning : tone === 'muted' ? styles.buttonMuted : styles.buttonPrimary;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        toneStyle,
        pressed && styles.buttonPressed,
        disabled && styles.buttonDisabled,
      ]}>
      <Text style={styles.buttonLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, paddingBottom: 48, backgroundColor: '#f8fafc' },
  heading: { fontSize: 20, fontWeight: '800', color: '#0f172a' },
  sub: { fontSize: 12, color: '#475569', marginTop: 4 },
  warning: { fontSize: 12, color: '#b91c1c', marginTop: 6 },
  meta: { fontSize: 12, color: '#0f172a', marginTop: 8, fontWeight: '600' },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#ffffff',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 10,
    fontSize: 14,
  },
  row: { flexDirection: 'row', gap: 8 },
  button: {
    flexGrow: 1,
    marginTop: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  buttonPrimary: { backgroundColor: '#1d4ed8' },
  buttonWarning: { backgroundColor: '#b45309' },
  buttonMuted: { backgroundColor: '#475569' },
  buttonPressed: { opacity: 0.8 },
  buttonDisabled: { opacity: 0.5 },
  buttonLabel: { color: '#ffffff', fontWeight: '700', fontSize: 13 },
  spinner: { marginTop: 12 },
  resultTitle: { marginTop: 16, fontSize: 13, fontWeight: '700', color: '#0f172a' },
  netInfoCard: {
    marginTop: 12,
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  netInfoTitle: { fontSize: 13, fontWeight: '700', color: '#0f172a' },
  netInfoLine: {
    fontFamily: 'monospace',
    fontSize: 11,
    color: '#0f172a',
    marginTop: 6,
  },
  result: {
    marginTop: 6,
    fontFamily: 'monospace',
    fontSize: 11,
    color: '#0f172a',
    backgroundColor: '#e2e8f0',
    borderRadius: 8,
    padding: 8,
  },
});
