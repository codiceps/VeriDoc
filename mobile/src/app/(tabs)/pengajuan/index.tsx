import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  listMyDocuments,
  PAGE_SIZE,
  type DocumentSummary,
} from '@/api/documents';
import { AppBar } from '@/components/AppBar';
import { formatDateIndo, sortDocumentsNewestFirst, statusMeta } from '@/utils/documentStatus';
import { useTheme } from '@/theme/ThemeProvider';
import { subscribePengajuanRefresh } from '@/notifications/pushEvents';
import { EmptyView } from '@/components/EmptyView';
import { ErrorView } from '@/components/ErrorView';
import { LoadingView } from '@/components/LoadingView';
import { JENIS_SURAT_LABELS } from '@/constants/applicationForm';
import { radius, spacing, typography } from '@/constants/theme';
import { mapApiError, isNetworkError } from '@/utils/apiError';

/**
 * Daftar pengajuan milik mahasiswa (Task 11.2; paginasi Task 12.0b).
 * FlatList + onEndReached memuat halaman berikut (append, ukuran 20), tanpa
 * memuat ulang seluruh daftar. Dimuat ulang saat layar fokus (diam-diam bila
 * daftar sudah ada), tanpa polling. Respons lambat/terlambat diabaikan
 * (requestSeq + mountedRef).
 */
export default function PengajuanListScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const [documents, setDocuments] = useState<DocumentSummary[] | null>(null);
  const [loading, setLoading] = useState(true); // pemuatan pertama
  const [refreshing, setRefreshing] = useState(false); // tarik-untuk-refresh
  const [error, setError] = useState<string | null>(null);
  const [focusError, setFocusError] = useState<string | null>(null); // gagal muat-ulang diam
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null); // gagal halaman berikut
  const [loadingMore, setLoadingMore] = useState(false); // spinner footer

  const mountedRef = useRef(true);
  const requestSeqRef = useRef(0);
  const pageRef = useRef(1);
  const hasMoreRef = useRef(false);
  const loadingMoreRef = useRef(false);
  const hasLoadedRef = useRef(false); // daftar sudah pernah dimuat?
  const documentsRef = useRef<DocumentSummary[] | null>(null); // cermin state utk merge

  /** Muat satu halaman (initial/refresh = halaman 1; selanjutnya append). */
  const load = useCallback(async (mode: 'initial' | 'refresh' | 'silent') => {
    const seq = ++requestSeqRef.current;
    if (mode === 'initial') setLoading(true);
    if (mode === 'refresh') setRefreshing(true);

    try {
      const data = await listMyDocuments(1, PAGE_SIZE);
      if (!mountedRef.current || seq !== requestSeqRef.current) return; // terlambat / unmount
      hasLoadedRef.current = true;
      setDocuments(data.documents);
      documentsRef.current = data.documents;
      pageRef.current = 1;
      hasMoreRef.current = data.pagination?.hasMore ?? false;
      setError(null);
      setFocusError(null);
      setLoadMoreError(null);
    } catch (err) {
      if (!mountedRef.current || seq !== requestSeqRef.current) return;
      if (mode === 'silent') {
        // Pertahankan daftar lama; tampilkan pesan singkat.
        setFocusError(isNetworkError(err) ? 'Tidak dapat memuat ulang. Periksa koneksi.' : mapApiError(err));
      } else {
        setError(mapApiError(err));
      }
    } finally {
      if (mountedRef.current && seq === requestSeqRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  /** Muat halaman berikutnya; append tanpa duplikat id. */
  const loadMore = useCallback(async () => {
    if (loadingMoreRef.current || !hasMoreRef.current) return;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    setLoadMoreError(null);
    const seq = ++requestSeqRef.current;
    const nextPage = pageRef.current + 1;
    try {
      const data = await listMyDocuments(nextPage, PAGE_SIZE);
      if (!mountedRef.current || seq !== requestSeqRef.current) return; // fokus/refresh mengalahkan respons lama
      hasLoadedRef.current = true;
      const seen = new Set((documentsRef.current ?? []).map((d) => d.id));
      const merged = sortDocumentsNewestFirst([
        ...(documentsRef.current ?? []),
        ...data.documents.filter((d) => !seen.has(d.id)),
      ]);
      setDocuments(merged);
      documentsRef.current = merged;
      pageRef.current = nextPage;
      hasMoreRef.current = data.pagination?.hasMore ?? false;
    } catch (err) {
      if (!mountedRef.current || seq !== requestSeqRef.current) return;
      // Daftar TIDAK diganti; footer menawarkan Coba lagi.
      setLoadMoreError(isNetworkError(err) ? 'Koneksi terputus.' : mapApiError(err));
    } finally {
      if (mountedRef.current && seq === requestSeqRef.current) {
        loadingMoreRef.current = false;
        setLoadingMore(false);
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      mountedRef.current = true;
      // Diam-diam bila daftar sudah ada; penuh saat pertama.
      void load(hasLoadedRef.current ? 'silent' : 'initial');
      return () => {
        mountedRef.current = false;
      };
    }, [load]),
  );

  const onRefresh = useCallback(() => {
    void load('refresh');
  }, [load]);

  const onEndReached = useCallback(() => {
    void loadMore();
  }, [loadMore]);

  // Push foreground status berubah → muat ulang halaman 1 diam-diam
  // (requestSeq global membatalkan respons loadMore lama; Task 12.1B).
  useEffect(() => {
    return subscribePengajuanRefresh(() => {
      if (hasLoadedRef.current) void load('silent');
    });
  }, [load]);

  const renderItem = useCallback(({ item }: { item: DocumentSummary }) => {
    const fields = (item.data_fields ?? {}) as Record<string, unknown>;
    return (
      <Pressable
        testID={`doc-${item.id}`}
        onPress={() => router.push(`/pengajuan/${item.id}` as never)}
        style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
        <View style={styles.cardTop}>
          <Text style={styles.cardTitle}>
            {JENIS_SURAT_LABELS[item.jenis_surat as keyof typeof JENIS_SURAT_LABELS] ?? item.jenis_surat}
          </Text>
          <StatusBadge status={item.status} />
        </View>
        <Text style={styles.cardMeta}>
          {formatDateIndo(item.created_at)}
          {typeof fields.nim === 'string' && fields.nim.length > 0 ? ` · NIM ${fields.nim}` : ''}
        </Text>
        <View style={styles.cardFooter}>
          <Ionicons name="chevron-forward" size={16} color={colors.text.muted} />
        </View>
      </Pressable>
    );
  }, [colors, styles]);

  if (loading && documents === null) {
    return <LoadingView message="Memuat pengajuan..." />;
  }

  if (error !== null && documents === null) {
    return (
      <ErrorView
        message={error}
        onRetry={() => {
          setError(null);
          void load('initial');
        }}
      />
    );
  }

  const list = documents ?? [];

  const listHeader = (
    <View>
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <Text style={styles.sub}>Semua pengajuan surat Anda.</Text>
        </View>
        <Pressable
          testID="buat-pengajuan-baru"
          onPress={() => router.push('/pengajuan/baru')}
          style={({ pressed }) => [styles.newButton, pressed && styles.pressed]}>
          <Ionicons name="add-circle-outline" size={18} color={colors.surface} />
          <Text style={styles.newButtonLabel}>Buat</Text>
        </Pressable>
      </View>
      {focusError ? <Text style={styles.focusError}>{focusError}</Text> : null}
    </View>
  );

  const listFooter = (
    <View style={styles.footerWrap}>
      {loadMoreError !== null ? (
        <Pressable
          testID="coba-lagi-halaman"
          onPress={() => {
            void loadMore();
          }}
          style={({ pressed }) => [styles.retryBox, pressed && styles.pressed]}>
          <Text style={styles.retryText}>{loadMoreError} Ketuk untuk coba lagi.</Text>
        </Pressable>
      ) : null}
      {loadingMore ? (
        <ActivityIndicator size="small" color={colors.primary} style={styles.moreSpinner} />
      ) : null}
    </View>
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <AppBar title="Riwayat" />
      <FlatList
        data={list}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        ListHeaderComponent={listHeader}
        ListFooterComponent={listFooter}
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <EmptyView
              icon="document-text-outline"
              message="Belum ada pengajuan"
              description="Ajukan surat aktif kuliah atau surat keterangan lulus dengan tombol di bawah."
            />
          </View>
        }
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        onEndReached={onEndReached}
        onEndReachedThreshold={0.5}
      />
    </SafeAreaView>
  );
}

/** Lencana status — label/warna dari statusMeta (satu tempat), token tema. */
export function StatusBadge({ status }: { status: string }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const meta = statusMeta(status);
  const styleByTone: Record<string, { bg: string; fg: string; border: string }> = {
    wait: { bg: colors.warnSoft, fg: colors.warning, border: colors.warning },
    process: { bg: colors.infoSoft, fg: colors.info, border: colors.info },
    done: { bg: colors.okSoft, fg: colors.ok, border: colors.ok },
    error: { bg: colors.errSoft, fg: colors.danger, border: colors.danger },
    unknown: { bg: colors.surface, fg: colors.text.subtle, border: colors.borderStrong },
  };
  const tone = styleByTone[meta.tone] ?? styleByTone.unknown;
  return (
    <View style={[styles.badge, { backgroundColor: tone.bg, borderColor: tone.border }]}>
      <Text style={[styles.badgeText, { color: tone.fg }]}>{meta.label}</Text>
    </View>
  );
}

const makeStyles = (colors: typeof import('@/constants/theme').colors) =>
  StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.xxl, paddingBottom: spacing.xl6, flexGrow: 1 },
  heading: { ...typography.heading, color: colors.text.primary },
  sub: { fontSize: 13, color: colors.text.secondary, marginTop: spacing.sm },
  focusError: {
    marginTop: spacing.lg,
    fontSize: 12,
    color: colors.warning,
  },
  emptyWrap: { flex: 1, justifyContent: 'center', minHeight: 320 },
  card: {
    marginTop: spacing.lg,
    padding: spacing.xl,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  cardTitle: { flex: 1, fontSize: 15, fontWeight: '700', color: colors.text.primary },
  cardMeta: { fontSize: 12, color: colors.text.subtle, marginTop: spacing.xs },
  cardFooter: { alignItems: 'flex-end', marginTop: spacing.xs },
  footerWrap: { marginTop: spacing.xxl },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  headerText: { flex: 1 },
  newButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
  },
  newButtonLabel: { fontSize: 13, fontWeight: '700', color: colors.surface },
  retryBox: {
    marginTop: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  retryText: { fontSize: 12, color: colors.text.secondary, textAlign: 'center' },
  moreSpinner: { marginTop: spacing.lg },
  button: {
    backgroundColor: colors.primary,
    paddingVertical: 13,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
  },
  buttonLabel: { color: colors.surface, fontWeight: '700', fontSize: 14 },
  badge: {
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderRadius: radius.sm,
    borderWidth: 1,
  },
  badgeText: { fontSize: 11, fontWeight: '700' },
  pressed: { opacity: 0.85 },
});
