import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { fonts } from '@/constants/theme';
import { useTheme } from '@/theme/ThemeProvider';

export type DialogOptions = {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  /** 'danger' memakai warna merah (--err), 'primary' memakai warna brand (--brand). */
  tone?: 'primary' | 'danger';
  /** Sembunyikan tombol batal untuk dialog informasi satu tombol. Default: true. */
  showCancel?: boolean;
  onConfirm?: () => void;
  onCancel?: () => void;
};

type DialogContextValue = {
  showDialog: (options: DialogOptions) => void;
  hideDialog: () => void;
};

const DialogContext = createContext<DialogContextValue | null>(null);

export function useDialog(): DialogContextValue {
  const ctx = useContext(DialogContext);
  if (!ctx) {
    throw new Error('useDialog harus dipanggil di dalam DialogProvider');
  }
  return ctx;
}

/**
 * Provider dialog kustom bergaya Matcha (`v-dialog` pada matcha_ui.html)
 * untuk menggantikan `Alert.alert` bawaan sistem di seluruh aplikasi.
 */
export function DialogProvider({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const [dialog, setDialog] = useState<DialogOptions | null>(null);

  const showDialog = useCallback((options: DialogOptions) => {
    setDialog(options);
  }, []);

  const hideDialog = useCallback(() => {
    setDialog(null);
  }, []);

  const handleCancel = useCallback(() => {
    const cb = dialog?.onCancel;
    setDialog(null);
    cb?.();
  }, [dialog]);

  const handleConfirm = useCallback(() => {
    const cb = dialog?.onConfirm;
    setDialog(null);
    cb?.();
  }, [dialog]);

  const showCancel = dialog?.showCancel ?? true;
  const isDanger = dialog?.tone === 'danger';

  return (
    <DialogContext.Provider value={{ showDialog, hideDialog }}>
      {children}
      <Modal
        visible={dialog !== null}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={handleCancel}>
        <Pressable style={styles.overlay} onPress={handleCancel}>
          <Pressable style={styles.card} onPress={() => {}}>
            <View style={styles.body}>
              <Text style={styles.title}>{dialog?.title ?? ''}</Text>
              {dialog?.message ? <Text style={styles.desc}>{dialog.message}</Text> : null}
            </View>
            <View style={styles.footer}>
              {showCancel ? (
                <Pressable
                  testID="dialog-cancel"
                  onPress={handleCancel}
                  style={({ pressed }) => [styles.btnCancel, pressed && styles.btnCancelPressed]}>
                  <Text style={styles.btnCancelText}>{dialog?.cancelText ?? 'Batal'}</Text>
                </Pressable>
              ) : null}
              <Pressable
                testID="dialog-confirm"
                onPress={handleConfirm}
                style={({ pressed }) => [
                  styles.btnConfirm,
                  isDanger ? styles.btnDanger : styles.btnPrimary,
                  pressed && styles.btnConfirmPressed,
                ]}>
                <Text
                  style={[
                    styles.btnConfirmText,
                    { color: isDanger ? '#ffffff' : colors.onBrand },
                  ]}>
                  {dialog?.confirmText ?? 'Lanjutkan'}
                </Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </DialogContext.Provider>
  );
}

const makeStyles = (colors: typeof import('@/constants/theme').colors) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: 'rgba(10, 18, 32, 0.55)',
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 16,
    },
    card: {
      width: '100%',
      maxWidth: 420,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.line,
      borderRadius: 24,
      overflow: 'hidden',
      shadowColor: '#19221b',
      shadowOffset: { width: 0, height: 12 },
      shadowOpacity: 0.22,
      shadowRadius: 24,
      elevation: 12,
    },
    body: {
      paddingTop: 24,
      paddingHorizontal: 24,
      paddingBottom: 22,
    },
    title: {
      fontSize: 18,
      lineHeight: 25,
      fontFamily: fonts.bold,
      color: colors.text.primary,
      includeFontPadding: false,
    },
    desc: {
      marginTop: 8,
      fontSize: 14,
      fontFamily: fonts.regular,
      lineHeight: 22,
      color: colors.text.secondary,
      includeFontPadding: false,
    },
    footer: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      alignItems: 'center',
      gap: 10,
      paddingVertical: 14,
      paddingHorizontal: 24,
      borderTopWidth: 1,
      borderTopColor: colors.line,
      backgroundColor: colors.surface2,
    },
    btnCancel: {
      backgroundColor: 'transparent',
      borderWidth: 1,
      borderColor: colors.line2,
      borderRadius: 13,
      paddingVertical: 11,
      paddingHorizontal: 18,
      minHeight: 44,
      alignItems: 'center',
      justifyContent: 'center',
    },
    btnCancelPressed: {
      backgroundColor: colors.line,
    },
    btnCancelText: {
      fontSize: 14,
      fontFamily: fonts.semibold,
      color: colors.text.primary,
    },
    btnConfirm: {
      borderRadius: 13,
      paddingVertical: 11,
      paddingHorizontal: 18,
      minHeight: 44,
      alignItems: 'center',
      justifyContent: 'center',
    },
    btnPrimary: {
      backgroundColor: colors.primary,
    },
    btnDanger: {
      backgroundColor: colors.err,
    },
    btnConfirmPressed: {
      opacity: 0.82,
    },
    btnConfirmText: {
      fontSize: 14,
      fontFamily: fonts.semibold,
    },
  });
