import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  getApiBaseUrl,
  getApiUrlSource,
  isLocalApiUrl,
  normalizeApiUrl,
  resetApiUrl,
  saveApiUrl,
  testApiConnection,
} from '@/api/config';
import { clearTokens } from '@/auth/tokenStorage';
import { useAuth } from '@/auth/AuthContext';
import { radius, spacing } from '@/constants/theme';
import { useTheme } from '@/theme/ThemeProvider';

type Props = {
  visible: boolean;
  onClose: () => void;
  /** Dipanggil setelah alamat berubah (Simpan/Reset). */
  onChanged?: () => void;
};

const SOURCE_LABEL: Record<'build' | 'manual', string> = {
  build: 'Bawaan build',
  manual: 'Diatur manual',
};

/** Modal "Pengaturan server" (Task 13.7). Hanya dipakai saat tidak terautentikasi. */
export function ServerSettingsSheet({ visible, onClose, onChanged }: Props) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const insets = useSafeAreaInsets();
  const { retryBootstrap } = useAuth();

  const [input, setInput] = useState(() => getApiBaseUrl());
  const [error, setError] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [source, setSource] = useState<'build' | 'manual'>(() => getApiUrlSource());

  const normalized = useMemo(() => normalizeApiUrl(input), [input]);

  const handleTest = async () => {
    if (testing || saving) return;
    setError(null);
    if (!normalized.ok) {
      setTestResult(null);
      setError(normalized.error);
      return;
    }
    setTesting(true);
    try {
      const result = await testApiConnection(normalized.value);
      setTestResult(result);
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async () => {
    if (saving || testing) return;
    setError(null);
    if (!normalized.ok) {
      setError(normalized.error);
      return;
    }
    setSaving(true);
    try {
      const result = await saveApiUrl(normalized.value);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      // Token dari alamat lama TIDAK boleh terkirim ke alamat baru.
      await clearTokens();
      setSource('manual');
      onChanged?.();
      onClose();
      retryBootstrap();
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (saving || testing) return;
    setError(null);
    setSaving(true);
    try {
      await resetApiUrl();
      await clearTokens();
      setSource('build');
      onChanged?.();
      onClose();
      retryBootstrap();
    } finally {
      setSaving(false);
    }
  };

  const busy = saving || testing;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <KeyboardAvoidingView
          style={styles.avoider}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 24) + spacing.md }]}>
            <ScrollView keyboardShouldPersistTaps="handled" testID="server-sheet">
              <Text style={styles.title}>Pengaturan server</Text>

              <Text style={styles.label}>Alamat aktif</Text>
              <Text style={styles.activeUrl} testID="server-active-url">
                {getApiBaseUrl() || '(belum diisi)'}
              </Text>
              <Text style={styles.source} testID="server-source">
                Sumber: {SOURCE_LABEL[source]}
              </Text>

              <Text style={styles.label}>Alamat server</Text>
              <TextInput
                style={styles.input}
                value={input}
                onChangeText={(text) => {
                  setInput(text);
                  setTestResult(null);
                }}
                placeholder="http://10.1.2.3:3001/api"
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                editable={!busy}
                testID="server-url-input"
              />

              {normalized.ok ? (
                <Text style={styles.preview} testID="server-normalized-preview">
                  Akan disimpan: {normalized.value}
                </Text>
              ) : (
                <Text style={styles.preview} testID="server-normalized-preview">
                  Alamat belum valid
                </Text>
              )}

              {normalized.ok && !isLocalApiUrl(normalized.value) ? (
                <Text style={styles.warning} testID="server-warning">
                  Peringatan: alamat ini bukan jaringan lokal/localhost. Pastikan Anda
                  mempercayai servernya.
                </Text>
              ) : null}

              {!normalized.ok ? (
                <Text style={styles.errorText} testID="server-error">
                  {normalized.error}
                </Text>
              ) : null}

              {testResult ? (
                <Text
                  style={[styles.testText, testResult.ok ? styles.testOk : styles.testFail]}
                  testID="server-test-result">
                  {testResult.message}
                </Text>
              ) : null}

              <View style={styles.row}>
                <Pressable
                  onPress={handleTest}
                  disabled={busy}
                  style={({ pressed }) => [
                    styles.button,
                    styles.buttonSecondary,
                    pressed && styles.buttonPressed,
                    busy && styles.buttonDisabled,
                  ]}
                  testID="server-test">
                  {testing ? (
                    <ActivityIndicator color={colors.primary} />
                  ) : (
                    <Text style={styles.buttonSecondaryLabel}>Tes koneksi</Text>
                  )}
                </Pressable>

                <Pressable
                  onPress={handleSave}
                  disabled={busy}
                  style={({ pressed }) => [
                    styles.button,
                    styles.buttonPrimary,
                    pressed && styles.buttonPressed,
                    busy && styles.buttonDisabled,
                  ]}
                  testID="server-save">
                  {saving ? (
                    <ActivityIndicator color={colors.onBrand} />
                  ) : (
                    <Text style={styles.buttonPrimaryLabel}>Simpan</Text>
                  )}
                </Pressable>
              </View>

              {error ? (
                <Text style={styles.errorText} testID="server-error">
                  {error}
                </Text>
              ) : null}

              <Pressable
                onPress={handleReset}
                disabled={busy}
                style={({ pressed }) => [
                  styles.reset,
                  pressed && styles.buttonPressed,
                  busy && styles.buttonDisabled,
                ]}
                testID="server-reset">
                <Text style={styles.resetLabel}>Kembalikan ke bawaan</Text>
              </Pressable>

              <Pressable
                onPress={onClose}
                disabled={saving}
                style={({ pressed }) => [
                  styles.close,
                  pressed && styles.buttonPressed,
                  saving && styles.buttonDisabled,
                ]}
                testID="server-close">
                <Text style={styles.closeLabel}>Tutup</Text>
              </Pressable>

              <Text style={styles.note}>
                Menyimpan alamat baru akan mengakhiri sesi saat ini; Anda perlu masuk ulang.
              </Text>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const makeStyles = (colors: typeof import('@/constants/theme').colors) =>
  StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
    avoider: { width: '100%' },
    sheet: {
      backgroundColor: colors.background,
      borderTopLeftRadius: radius.md,
      borderTopRightRadius: radius.md,
      paddingHorizontal: spacing.xl,
      paddingTop: spacing.xl,
      maxHeight: '90%',
    },
    title: { fontSize: 18, fontWeight: '800', color: colors.text.primary },
    label: { marginTop: spacing.lg, fontSize: 12, fontWeight: '700', color: colors.text.primary },
    activeUrl: { marginTop: 4, fontSize: 13, color: colors.text.secondary },
    source: { marginTop: 2, fontSize: 12, color: colors.text.subtle },
    input: {
      borderWidth: 1,
      borderColor: colors.borderStrong,
      backgroundColor: colors.surface,
      borderRadius: radius.sm,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.md,
      marginTop: 6,
      fontSize: 14,
      color: colors.text.primary,
    },
    preview: { marginTop: 6, fontSize: 12, color: colors.text.subtle },
    warning: { marginTop: spacing.sm, fontSize: 12, color: colors.warning },
    testText: { marginTop: spacing.sm, fontSize: 13, fontWeight: '700' },
    testOk: { color: colors.ok },
    testFail: { color: colors.danger },
    errorText: { marginTop: spacing.sm, fontSize: 13, color: colors.danger },
    row: { flexDirection: 'row', marginTop: spacing.lg },
    button: {
      flex: 1,
      paddingVertical: 13,
      borderRadius: radius.sm,
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: 46,
    },
    buttonSecondary: {
      borderWidth: 1,
      borderColor: colors.primary,
      marginRight: spacing.md,
    },
    buttonPrimary: { backgroundColor: colors.primary },
    buttonPressed: { opacity: 0.85 },
    buttonDisabled: { opacity: 0.5 },
    buttonSecondaryLabel: { color: colors.primary, fontWeight: '700', fontSize: 14 },
    buttonPrimaryLabel: { color: colors.onBrand, fontWeight: '700', fontSize: 14 },
    reset: { marginTop: spacing.lg, alignItems: 'center', paddingVertical: 10 },
    resetLabel: { color: colors.primary, fontWeight: '700', fontSize: 13 },
    close: { marginTop: spacing.sm, alignItems: 'center', paddingVertical: 10 },
    closeLabel: { color: colors.text.secondary, fontWeight: '700', fontSize: 13 },
    note: { marginTop: spacing.md, fontSize: 11, color: colors.text.muted },
  });
