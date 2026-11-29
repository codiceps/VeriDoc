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
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/AuthContext';
import { useTheme } from '@/theme/ThemeProvider';
import {
  API_URL_MISSING_MESSAGE,
  isApiUrlConfigured,
  loadApiUrl,
} from '@/api/config';
import { ServerSettingsLink } from '@/components/ServerSettingsLink';
import { MOBILE_ROLE_ERROR_MESSAGE, mapLoginError } from '@/utils/apiError';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Layar masuk untuk role Mahasiswa (dipindah dari src/app/index.tsx pada Task 10.2). */
export default function LoginScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const insets = useSafeAreaInsets();
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [apiConfigured, setApiConfigured] = useState(isApiUrlConfigured());

  // Muat alamat tersimpan sekali supaya status konfigurasi akurat.
  useEffect(() => {
    void loadApiUrl().then(() => setApiConfigured(isApiUrlConfigured()));
  }, []);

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

  return (
    <SafeAreaView style={styles.flex} edges={['top']}>
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: 48 + insets.bottom }]}
        keyboardShouldPersistTaps="handled">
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
          {submitting ? <ActivityIndicator color={colors.surface} /> : <Text style={styles.buttonLabel}>Masuk</Text>}
        </Pressable>

        <Text style={styles.hint}>Layar uji API (dev): buka rute /dev lewat URL aplikasi.</Text>

        <ServerSettingsLink onChanged={() => setApiConfigured(isApiUrlConfigured())} />
      </ScrollView>
    </KeyboardAvoidingView>
    </SafeAreaView>
  );
}


const makeStyles = (colors: typeof import('@/constants/theme').colors) =>
  StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, paddingBottom: 48 },
  heading: { fontSize: 22, fontWeight: '800', color: colors.text.primary },
  sub: { fontSize: 13, color: colors.text.secondary, marginTop: 4 },
  label: { fontSize: 12, fontWeight: '700', color: colors.text.primary, marginTop: 16 },
  input: {
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 6,
    fontSize: 14,
    color: colors.text.primary,
  },
  passwordRow: { flexDirection: 'row', alignItems: 'center' },
  passwordInput: { flex: 1 },
  passwordToggle: { marginLeft: 8, marginTop: 6, paddingVertical: 10, paddingHorizontal: 8 },
  passwordToggleText: { color: colors.primary, fontSize: 12, fontWeight: '700' },
  warning: { marginTop: 12, fontSize: 12, color: colors.warning },
  errorText: { marginTop: 12, fontSize: 13, color: colors.danger },
  button: {
    marginTop: 16,
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
  },
  buttonPrimary: { backgroundColor: colors.primary },
  buttonPressed: { opacity: 0.85 },
  buttonDisabled: { opacity: 0.5 },
  buttonLabel: { color: colors.onBrand, fontWeight: '700', fontSize: 14 },
  hint: { marginTop: 20, fontSize: 11, color: colors.text.muted },
});
