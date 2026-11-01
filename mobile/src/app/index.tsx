import { useCallback, useState } from 'react';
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

import { useAuth } from '@/auth/AuthContext';
import { API_URL_MISSING_MESSAGE, isApiUrlConfigured } from '@/constants/config';
import { MOBILE_ROLE_ERROR_MESSAGE, mapLoginError } from '@/utils/apiError';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Layar masuk untuk role Mahasiswa.
 * Navigasi tab + route guard menyusul di Task 10.2; saat ini satu layar
 * berpindah berdasarkan status AuthContext.
 */
export default function LoginScreen() {
  const { status, user, bootstrapError, login, logout, retryBootstrap } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const apiConfigured = isApiUrlConfigured();

  const validate = useCallback((): string | null => {
    if (!email.trim()) return 'Email wajib diisi';
    if (!EMAIL_PATTERN.test(email.trim())) return 'Format email tidak valid';
    if (!password) return 'Password wajib diisi';
    return null;
  }, [email, password]);

  const handleLogin = useCallback(async () => {
    if (submitting) return;

    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await login(email.trim(), password);
      setPassword('');
    } catch (err) {
      const message =
        err instanceof Error && err.message === MOBILE_ROLE_ERROR_MESSAGE
          ? MOBILE_ROLE_ERROR_MESSAGE
          : mapLoginError(err);
      setError(message);
    } finally {
      setSubmitting(false);
    }
  }, [email, login, password, submitting, validate]);

  const handleLogout = useCallback(async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
    }
  }, [loggingOut, logout]);

  if (status === 'loading') {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
        <Text style={styles.centeredText}>Memuat sesi…</Text>
      </View>
    );
  }

  if (status === 'authenticated' && user) {
    return (
      <View style={styles.flex}>
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.heading}>Beranda sementara</Text>
          <Text style={styles.sub}>Navigasi tab dan halaman utama dibuat pada Task 10.2.</Text>

          <View style={styles.card}>
            <Text style={styles.cardLabel}>Nama</Text>
            <Text style={styles.cardValue}>{user.name}</Text>
            <Text style={styles.cardLabel}>Email</Text>
            <Text style={styles.cardValue}>{user.email}</Text>
            <Text style={styles.cardLabel}>Role</Text>
            <Text style={styles.cardValue}>{user.role}</Text>
          </View>

          <Pressable
            onPress={handleLogout}
            disabled={loggingOut}
            style={({ pressed }) => [
              styles.button,
              styles.buttonDanger,
              pressed && styles.buttonPressed,
              loggingOut && styles.buttonDisabled,
            ]}>
            {loggingOut ? <ActivityIndicator color="#ffffff" /> : <Text style={styles.buttonLabel}>Keluar</Text>}
          </Pressable>
        </ScrollView>
      </View>
    );
  }

  if (bootstrapError) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorTitle}>Sesi tidak dapat dimuat</Text>
        <Text style={styles.errorText}>{bootstrapError}</Text>
        <Pressable
          onPress={retryBootstrap}
          style={({ pressed }) => [styles.button, styles.buttonPrimary, pressed && styles.buttonPressed]}>
          <Text style={styles.buttonLabel}>Coba lagi</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.heading}>Masuk VeriDoc</Text>
        <Text style={styles.sub}>Aplikasi ini khusus akun Mahasiswa.</Text>

        {!apiConfigured ? <Text style={styles.warning}>{API_URL_MISSING_MESSAGE}</Text> : null}

        <Text style={styles.label}>Email</Text>
        <TextInput
          style={styles.input}
          value={email}
          onChangeText={setEmail}
          placeholder="nama@contoh.ac.id"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          editable={!submitting}
          testID="login-email"
        />

        <Text style={styles.label}>Password</Text>
        <View style={styles.passwordRow}>
          <TextInput
            style={[styles.input, styles.passwordInput]}
            value={password}
            onChangeText={setPassword}
            placeholder="Password"
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            autoCorrect={false}
            editable={!submitting}
            testID="login-password"
          />
          <Pressable
            onPress={() => setShowPassword((prev) => !prev)}
            style={styles.passwordToggle}
            accessibilityRole="button"
            accessibilityLabel={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}>
            <Text style={styles.passwordToggleText}>{showPassword ? 'Sembunyikan' : 'Tampilkan'}</Text>
          </Pressable>
        </View>

        {error ? (
          <Text style={styles.errorText} testID="login-error">
            {error}
          </Text>
        ) : null}

        <Pressable
          onPress={handleLogin}
          disabled={submitting || !apiConfigured}
          style={({ pressed }) => [
            styles.button,
            styles.buttonPrimary,
            pressed && styles.buttonPressed,
            (submitting || !apiConfigured) && styles.buttonDisabled,
          ]}>
          {submitting ? <ActivityIndicator color="#ffffff" /> : <Text style={styles.buttonLabel}>Masuk</Text>}
        </Pressable>

        <Text style={styles.hint}>Layar uji API (dev): buka rute /dev lewat URL aplikasi.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: '#f8fafc' },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: '#f8fafc' },
  centeredText: { marginTop: 12, color: '#475569', fontSize: 13 },
  content: { padding: 20, paddingBottom: 48 },
  heading: { fontSize: 22, fontWeight: '800', color: '#0f172a' },
  sub: { fontSize: 13, color: '#475569', marginTop: 4 },
  label: { fontSize: 12, fontWeight: '700', color: '#0f172a', marginTop: 16 },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#ffffff',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 6,
    fontSize: 14,
  },
  passwordRow: { flexDirection: 'row', alignItems: 'center' },
  passwordInput: { flex: 1 },
  passwordToggle: { marginLeft: 8, marginTop: 6, paddingVertical: 10, paddingHorizontal: 8 },
  passwordToggleText: { color: '#1d4ed8', fontSize: 12, fontWeight: '700' },
  warning: { marginTop: 12, fontSize: 12, color: '#b91c1c' },
  errorText: { marginTop: 12, fontSize: 13, color: '#b91c1c' },
  errorTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a', textAlign: 'center' },
  button: {
    marginTop: 16,
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
  },
  buttonPrimary: { backgroundColor: '#1d4ed8' },
  buttonDanger: { backgroundColor: '#b91c1c' },
  buttonPressed: { opacity: 0.85 },
  buttonDisabled: { opacity: 0.5 },
  buttonLabel: { color: '#ffffff', fontWeight: '700', fontSize: 14 },
  hint: { marginTop: 20, fontSize: 11, color: '#94a3b8' },
  card: {
    marginTop: 20,
    padding: 16,
    borderRadius: 10,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  cardLabel: { fontSize: 11, color: '#64748b', marginTop: 8 },
  cardValue: { fontSize: 15, color: '#0f172a', fontWeight: '600' },
});
