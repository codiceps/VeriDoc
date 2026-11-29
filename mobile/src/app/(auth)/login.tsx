import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { type ComponentRef, useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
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
import { fonts } from '@/constants/theme';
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
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const scrollViewRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const passwordInputRef = useRef<ComponentRef<typeof TextInput>>(null);

  // Muat alamat server tersimpan sekali supaya status konfigurasi akurat.
  useEffect(() => {
    void loadApiUrl().then(() => setApiConfigured(isApiUrlConfigured()));
  }, []);

  // Lacak tinggi keyboard agar kolom password & tombol Masuk tetap terlihat di Android/iOS.
  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, (e) => {
      setKeyboardHeight(e.endCoordinates.height);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const scrollToForm = useCallback(() => {
    setTimeout(() => {
      scrollViewRef.current?.scrollTo({ y: 120, animated: true });
    }, 100);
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

  const isKeyboardOpen = keyboardHeight > 0;

  return (
    <View style={styles.root}>
      <StatusBar style="light" />

      {/* Latar foto perpustakaan + overlay biru langit gelap */}
      <Image source={LOGIN_BG} style={StyleSheet.absoluteFill} contentFit="cover" />
      <View style={styles.bgOverlayPrimary} />
      <View style={styles.bgOverlayDepth} />

      <SafeAreaView style={styles.flex} edges={['top']}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <ScrollView
            ref={scrollViewRef}
            contentContainerStyle={[
              styles.scrollContent,
              isKeyboardOpen && styles.scrollContentKeyboard,
              { paddingBottom: (isKeyboardOpen ? 20 : 32) + insets.bottom },
            ]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            {/* Branding atas — logo transparan di tengah tanpa background putih */}
            <View style={styles.brandSection}>
              <Image
                source={VERIDOC_LOGO}
                style={styles.logoImg}
                contentFit="contain"
                tintColor="#ffffff"
              />
              <Text style={styles.welcomeTitle}>Selamat Datang di VeriDoc</Text>
              <Text style={styles.welcomeDesc}>
                Sistem validasi dokumen akademik dengan tanda tangan digital. Ajukan,
                verifikasi, dan validasi surat akademik dengan aman dan efisien.
              </Text>
            </View>

            {/* Kartu Form Glassmorphism */}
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
                  <Ionicons name="mail-outline" size={19} color="#456282" />
                  <TextInput
                    style={styles.input}
                    value={email}
                    onChangeText={(text) => {
                      setEmail(text);
                      if (error) setError(null);
                    }}
                    placeholder="Masukkan email Anda"
                    placeholderTextColor="#94A3B8"
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    returnKeyType="next"
                    onFocus={scrollToForm}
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
                  <Ionicons name="lock-closed-outline" size={19} color="#456282" />
                  <TextInput
                    ref={passwordInputRef}
                    style={styles.input}
                    value={password}
                    onChangeText={(text) => {
                      setPassword(text);
                      if (error) setError(null);
                    }}
                    placeholder="••••••••"
                    placeholderTextColor="#94A3B8"
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="done"
                    onFocus={scrollToForm}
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
                      color="#456282"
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

              {/* Tombol Masuk (Sky Blue) */}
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
              color="#BAE6FD"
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
    backgroundColor: '#0a2540',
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
    backgroundColor: 'rgba(11, 78, 155, 0.72)',
  },
  bgOverlayDepth: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(6, 22, 48, 0.3)',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  scrollContentKeyboard: {
    justifyContent: 'flex-start',
    paddingTop: 12,
  },
  brandSection: {
    alignItems: 'center',
    marginBottom: 24,
  },
  logoImg: {
    width: 176,
    height: 54,
    marginBottom: 14,
  },
  welcomeTitle: {
    fontSize: 24,
    lineHeight: 32,
    fontFamily: fonts.extrabold,
    color: '#ffffff',
    textAlign: 'center',
    marginBottom: 8,
    includeFontPadding: false,
  },
  welcomeDesc: {
    fontSize: 13.5,
    fontFamily: fonts.regular,
    lineHeight: 21,
    color: 'rgba(255, 255, 255, 0.88)',
    textAlign: 'center',
    paddingHorizontal: 8,
    includeFontPadding: false,
  },
  glassCard: {
    backgroundColor: 'rgba(15, 40, 78, 0.76)',
    borderRadius: 28,
    borderWidth: 1,
    borderColor: 'rgba(186, 230, 253, 0.25)',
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
    fontSize: 20,
    lineHeight: 27,
    fontFamily: fonts.bold,
    color: '#ffffff',
    marginBottom: 4,
    includeFontPadding: false,
  },
  cardSubtitle: {
    fontSize: 13,
    lineHeight: 19,
    fontFamily: fonts.regular,
    color: 'rgba(224, 242, 254, 0.82)',
    includeFontPadding: false,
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
    fontFamily: fonts.medium,
    lineHeight: 17,
    color: '#FDE68A',
  },
  fieldGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 13,
    fontFamily: fonts.semibold,
    color: 'rgba(240, 249, 255, 0.94)',
    marginBottom: 7,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.97)',
    borderRadius: 12,
    paddingHorizontal: 13,
    height: 48,
    gap: 10,
  },
  input: {
    flex: 1,
    fontSize: 14,
    fontFamily: fonts.medium,
    color: '#0c2340',
    paddingVertical: 0,
    includeFontPadding: false,
    textAlignVertical: 'center',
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
    fontFamily: fonts.medium,
    color: '#FECACA',
  },
  submitBtn: {
    marginTop: 6,
    backgroundColor: '#0b7ef5',
    borderRadius: 12,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0284c7',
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
    fontFamily: fonts.bold,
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
    fontFamily: fonts.regular,
    color: 'rgba(224, 242, 254, 0.82)',
  },
  footerLink: {
    fontSize: 12.5,
    fontFamily: fonts.semibold,
    color: '#7DD3FC',
  },
  copyright: {
    textAlign: 'center',
    fontSize: 11.5,
    fontFamily: fonts.regular,
    color: 'rgba(224, 242, 254, 0.68)',
    marginTop: 10,
  },
});
