import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { type ComponentRef, useCallback, useEffect, useRef, useState } from 'react';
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

import {
  API_URL_MISSING_MESSAGE,
  isApiUrlConfigured,
  loadApiUrl,
} from '@/api/config';
import { useAuth } from '@/auth/AuthContext';
import { useDialog } from '@/components/AppDialog';
import { ServerSettingsLink } from '@/components/ServerSettingsLink';
import { MOBILE_ROLE_ERROR_MESSAGE, mapLoginError } from '@/utils/apiError';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const LOGIN_BG = require('../../../assets/images/login-bg.jpg') as number;
const VERIDOC_LOGO = require('../../../assets/images/veridoc-logo.png') as number;

/** Layar masuk Mahasiswa bergaya glassmorphism seperti halaman login web. */
export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { login } = useAuth();
  const { showDialog } = useDialog();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [apiConfigured, setApiConfigured] = useState(isApiUrlConfigured());

  const passwordInputRef = useRef<ComponentRef<typeof TextInput>>(null);

  // Muat alamat server tersimpan sekali supaya status konfigurasi akurat.
  useEffect(() => {
    void loadApiUrl().then(() => setApiConfigured(isApiUrlConfigured()));
  }, []);

  const validate = useCallback((): string | null => {
    if (!email.trim()) return 'Email wajib diisi';
    if (!EMAIL_PATTERN.test(email.trim())) return 'Format email tidak valid';
    if (!password) return 'Kata sandi wajib diisi';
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

  const handleContactAdmin = useCallback(() => {
    showDialog({
      title: 'Hubungi Admin Tata Usaha',
      message:
        'Belum memiliki akun atau lupa kata sandi? Silakan hubungi bagian BAAK / Admin Tata Usaha kampus untuk aktivasi akun mahasiswa VeriDoc.',
      confirmText: 'Mengerti',
      showCancel: false,
      tone: 'primary',
    });
  }, [showDialog]);

  return (
    <View style={styles.root}>
      <StatusBar style="light" />

      {/* Latar foto perpustakaan + overlay biru gelap (paritas Login.jsx web) */}
      <Image source={LOGIN_BG} style={StyleSheet.absoluteFill} contentFit="cover" />
      <View style={styles.bgOverlayPrimary} />
      <View style={styles.bgOverlayDepth} />

      <SafeAreaView style={styles.flex} edges={['top']}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView
            contentContainerStyle={[
              styles.scrollContent,
              { paddingBottom: 32 + insets.bottom },
            ]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            {/* Branding atas (seperti panel kiri web) */}
            <View style={styles.brandSection}>
              <View style={styles.logoBadge}>
                <Image
                  source={VERIDOC_LOGO}
                  style={styles.logoImg}
                  contentFit="contain"
                />
              </View>
              <Text style={styles.welcomeTitle}>Selamat Datang di VeriDoc</Text>
              <Text style={styles.welcomeDesc}>
                Sistem validasi dokumen akademik dengan tanda tangan digital. Ajukan,
                verifikasi, dan validasi surat akademik dengan aman dan efisien.
              </Text>
            </View>

            {/* Kartu Form Glassmorphism (seperti panel kanan web) */}
            <View style={styles.glassCard}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>Masuk ke Akun VeriDoc</Text>
                <Text style={styles.cardSubtitle}>
                  Masukkan email dan kata sandi Anda
                </Text>
              </View>

              {!apiConfigured ? (
                <View style={styles.warningBox}>
                  <Ionicons name="warning-outline" size={16} color="#FDE68A" />
                  <Text style={styles.warningText}>{API_URL_MISSING_MESSAGE}</Text>
                </View>
              ) : null}

              {/* Input Email */}
              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Email</Text>
                <View style={styles.inputBox}>
                  <Ionicons name="mail-outline" size={19} color="#4B5563" />
                  <TextInput
                    style={styles.input}
                    value={email}
                    onChangeText={(text) => {
                      setEmail(text);
                      if (error) setError(null);
                    }}
                    placeholder="Masukkan email Anda"
                    placeholderTextColor="#9CA3AF"
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    returnKeyType="next"
                    onSubmitEditing={() => passwordInputRef.current?.focus()}
                    editable={!submitting}
                    testID="login-email"
                  />
                </View>
              </View>

              {/* Input Kata Sandi */}
              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Kata Sandi</Text>
                <View style={styles.inputBox}>
                  <Ionicons name="lock-closed-outline" size={19} color="#4B5563" />
                  <TextInput
                    ref={passwordInputRef}
                    style={styles.input}
                    value={password}
                    onChangeText={(text) => {
                      setPassword(text);
                      if (error) setError(null);
                    }}
                    placeholder="••••••••"
                    placeholderTextColor="#9CA3AF"
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="done"
                    onSubmitEditing={handleLogin}
                    editable={!submitting}
                    testID="login-password"
                  />
                  <Pressable
                    onPress={() => setShowPassword((prev) => !prev)}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel={
                      showPassword ? 'Sembunyikan password' : 'Tampilkan password'
                    }
                    style={styles.eyeBtn}>
                    <Ionicons
                      name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={20}
                      color="#4B5563"
                    />
                  </Pressable>
                </View>
              </View>

              {/* Pesan Error */}
              {error ? (
                <View style={styles.errorBox}>
                  <Ionicons name="alert-circle-outline" size={16} color="#FCA5A5" />
                  <Text style={styles.errorText} testID="login-error">
                    {error}
                  </Text>
                </View>
              ) : null}

              {/* Tombol Masuk */}
              <Pressable
                onPress={handleLogin}
                disabled={submitting || !apiConfigured}
                style={({ pressed }) => [
                  styles.submitBtn,
                  pressed && styles.submitBtnPressed,
                  (submitting || !apiConfigured) && styles.submitBtnDisabled,
                ]}>
                {submitting ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text style={styles.submitLabel}>Masuk</Text>
                )}
              </Pressable>

              {/* Footer dalam kartu */}
              <View style={styles.cardFooter}>
                <Text style={styles.footerPrompt}>Belum punya akun? </Text>
                <Pressable onPress={handleContactAdmin} hitSlop={8}>
                  <Text style={styles.footerLink}>Hubungi Admin Tata Usaha</Text>
                </Pressable>
              </View>
            </View>

            {/* Pengaturan server & keterangan */}
            <ServerSettingsLink
              onChanged={() => setApiConfigured(isApiUrlConfigured())}
              color="#BFDBFE"
            />
            <Text style={styles.copyright}>
              Khusus akun Mahasiswa · © 2026 VeriDoc
            </Text>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0f244e',
  },
  flex: {
    flex: 1,
  },
  bgOverlayPrimary: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(18, 48, 118, 0.72)',
  },
  bgOverlayDepth: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(8, 18, 42, 0.28)',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingTop: 24,
  },
  brandSection: {
    marginBottom: 24,
  },
  logoBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginBottom: 18,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: 5,
  },
  logoImg: {
    width: 118,
    height: 36,
  },
  welcomeTitle: {
    fontSize: 27,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: -0.4,
    marginBottom: 8,
  },
  welcomeDesc: {
    fontSize: 13.5,
    lineHeight: 20,
    color: 'rgba(255, 255, 255, 0.88)',
  },
  glassCard: {
    backgroundColor: 'rgba(24, 42, 82, 0.76)',
    borderRadius: 28,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    padding: 24,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.3,
    shadowRadius: 24,
    elevation: 10,
  },
  cardHeader: {
    marginBottom: 20,
  },
  cardTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: -0.3,
    marginBottom: 4,
  },
  cardSubtitle: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.78)',
  },
  warningBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: 'rgba(180, 83, 9, 0.35)',
    borderWidth: 1,
    borderColor: 'rgba(253, 230, 138, 0.4)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 14,
  },
  warningText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    color: '#FDE68A',
  },
  fieldGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.92)',
    marginBottom: 7,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderRadius: 12,
    paddingHorizontal: 13,
    height: 48,
    gap: 10,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: '#191C1D',
    height: '100%',
  },
  eyeBtn: {
    padding: 4,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(185, 28, 28, 0.32)',
    borderWidth: 1,
    borderColor: 'rgba(252, 165, 165, 0.45)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  errorText: {
    flex: 1,
    fontSize: 12.5,
    color: '#FECACA',
    fontWeight: '500',
  },
  submitBtn: {
    marginTop: 6,
    backgroundColor: '#2563EB',
    borderRadius: 12,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#1D4ED8',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 4,
  },
  submitBtnPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.985 }],
  },
  submitBtnDisabled: {
    opacity: 0.5,
  },
  submitLabel: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
  cardFooter: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 20,
  },
  footerPrompt: {
    fontSize: 12.5,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  footerLink: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#93C5FD',
  },
  copyright: {
    textAlign: 'center',
    fontSize: 11.5,
    color: 'rgba(255, 255, 255, 0.65)',
    marginTop: 10,
  },
});
