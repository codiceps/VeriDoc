import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  listMyDocuments,
  PAGE_SIZE,
  type DocumentSummary,
} from '@/api/documents';
import { AppBar } from '@/components/AppBar';
import { EmptyView } from '@/components/EmptyView';
import { ErrorView } from '@/components/ErrorView';
import { LoadingView } from '@/components/LoadingView';
import { JENIS_SURAT_LABELS } from '@/constants/applicationForm';
import { radius, spacing } from '@/constants/theme';
import { subscribePengajuanRefresh } from '@/notifications/pushEvents';
import { useTheme } from '@/theme/ThemeProvider';
import { isNetworkError, mapApiError } from '@/utils/apiError';
import { formatDateIndo, sortDocumentsNewestFirst, statusMeta } from '@/utils/documentStatus';

type FilterType = 'all' | 'wait' | 'process' | 'done' | 'reject';
type SortType = 'newest' | 'oldest';

export default function PengajuanListScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const insets = useSafeAreaInsets();
  const bottomPad = 100 + insets.bottom;

  const [documents, setDocuments] = useState<DocumentSummary[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [focusError, setFocusError] = useState<string | null>(null);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  // Filters & sorting matching mobil_ui.html
  const [filter, setFilter] = useState<FilterType>('all');
  const [sort, setSort] = useState<SortType>('newest');

  const mountedRef = useRef(true);
  const requestSeqRef = useRef(0);
  const pageRef = useRef(1);
  const hasMoreRef = useRef(false);
  const loadingMoreRef = useRef(false);
  const hasLoadedRef = useRef(false);
  const documentsRef = useRef<DocumentSummary[] | null>(null);

  const load = useCallback(async (mode: 'initial' | 'refresh' | 'silent') => {
    const seq = ++requestSeqRef.current;
    if (mode === 'initial') setLoading(true);
    if (mode === 'refresh') setRefreshing(true);

    try {
      const data = await listMyDocuments(1, PAGE_SIZE);
      if (!mountedRef.current || seq !== requestSeqRef.current) return;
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

  const loadMore = useCallback(async () => {
    if (loadingMoreRef.current || !hasMoreRef.current) return;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    setLoadMoreError(null);
    const seq = ++requestSeqRef.current;
    const nextPage = pageRef.current + 1;
    try {
      const data = await listMyDocuments(nextPage, PAGE_SIZE);
      if (!mountedRef.current || seq !== requestSeqRef.current) return;
      pageRef.current = nextPage;
      hasMoreRef.current = data.pagination?.hasMore ?? false;
      const prev = documentsRef.current ?? [];
      const seen = new Set(prev.map((d) => d.id));
      const appended = data.documents.filter((d) => !seen.has(d.id));
      const merged = sortDocumentsNewestFirst([...prev, ...appended]);
      documentsRef.current = merged;
      setDocuments(merged);
    } catch (err) {
      if (!mountedRef.current || seq !== requestSeqRef.current) return;
      setLoadMoreError(isNetworkError(err) ? 'Koneksi terputus saat memuat halaman berikutnya.' : mapApiError(err));
    } finally {
      if (mountedRef.current && seq === requestSeqRef.current) {
        setLoadingMore(false);
        loadingMoreRef.current = false;
      }
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    const unsub = subscribePengajuanRefresh(() => {
      void load('silent');
    });
    return () => {
      mountedRef.current = false;
      unsub();
    };
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      if (hasLoadedRef.current) {
        void load('silent');
      } else {
        void load('initial');
      }
    }, [load])
  );

  const onRefresh = useCallback(() => {
    void load('refresh');
  }, [load]);

  const onEndReached = useCallback(() => {
    if (!loading && !refreshing && hasMoreRef.current && !loadingMoreRef.current) {
      void loadMore();
    }
  }, [loading, refreshing, loadMore]);

  // Counts for filter tabs
  const counts = useMemo(() => {
    const list = documents ?? [];
    let wait = 0;
    let process = 0;
    let done = 0;
    let reject = 0;

    for (const d of list) {
      if (d.status === 'PENDING_VERIFIKASI') wait++;
      else if (d.status === 'PENDING_TTD') process++;
      else if (d.status === 'SELESAI') done++;
      else if (d.status === 'DITOLAK') reject++;
    }

    return { all: list.length, wait, process, done, reject };
  }, [documents]);

  // Filtered & sorted list
  const filteredList = useMemo(() => {
    let arr = (documents ?? []).slice();

    if (filter === 'wait') {
      arr = arr.filter((d) => d.status === 'PENDING_VERIFIKASI');
    } else if (filter === 'process') {
      arr = arr.filter((d) => d.status === 'PENDING_TTD');
    } else if (filter === 'done') {
      arr = arr.filter((d) => d.status === 'SELESAI');
    } else if (filter === 'reject') {
      arr = arr.filter((d) => d.status === 'DITOLAK');
    }

    if (sort === 'newest') {
      arr.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    } else if (sort === 'oldest') {
      arr.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
    }

    return arr;
  }, [documents, filter, sort]);

  const renderItem = useCallback(
    ({ item }: { item: DocumentSummary }) => {
      const meta = statusMeta(item.status);
      const fields = (item.data_fields ?? {}) as Record<string, unknown>;
      const purpose = String(fields.tujuan || fields.keperluan || '');
      const title = JENIS_SURAT_LABELS[item.jenis_surat as keyof typeof JENIS_SURAT_LABELS] ?? item.jenis_surat;

      return (
        <Pressable
          testID={`doc-${item.id}`}
          onPress={() => router.push(`/pengajuan/${item.id}` as never)}
          style={({ pressed }) => [
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.line },
            pressed && styles.pressed,
          ]}>
          <View style={styles.cardHeader}>
            <Text style={[styles.cardId, { color: colors.text.secondary }]}>
              {item.id.length > 14 ? `${item.id.slice(0, 10)}...` : item.id}
            </Text>
            <View style={[styles.badge, { backgroundColor: meta.bg, borderColor: meta.border }]}>
              <View style={[styles.badgeDot, { backgroundColor: meta.color }]} />
              <Text style={[styles.badgeLabel, { color: meta.color }]}>{meta.label}</Text>
            </View>
          </View>

          <Text style={[styles.cardTitle, { color: colors.text.primary }]} numberOfLines={1}>
            {title}
          </Text>

          <View style={styles.cardMeta}>
            <Ionicons name="time-outline" size={13} color={colors.text.subtle} />
            <Text style={[styles.metaText, { color: colors.text.subtle }]}>
              {formatDateIndo(item.created_at)}
            </Text>
            {purpose ? (
              <>
                <Text style={[styles.dotSep, { color: colors.text.subtle }]}>•</Text>
                <Text style={[styles.metaText, { color: colors.text.secondary, flex: 1 }]} numberOfLines={1}>
                  {purpose}
                </Text>
              </>
            ) : null}
          </View>
        </Pressable>
      );
    },
    [colors, styles]
  );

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

  const listHeader = (
    <View>
      <View style={styles.screenHead}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.heading, { color: colors.text.primary }]}>Permohonan</Text>
          <Text style={[styles.sub, { color: colors.text.secondary }]}>Lacak dan kelola semua permohonan Anda.</Text>
        </View>
        <Pressable
          testID="buat-pengajuan-baru"
          onPress={() => router.push('/pengajuan/baru')}
          style={({ pressed }) => [
            styles.newButton,
            { backgroundColor: colors.primary },
            pressed && styles.pressed,
          ]}>
          <Ionicons name="add" size={18} color={colors.onBrand} />
          <Text style={[styles.newButtonLabel, { color: colors.onBrand }]}>Buat</Text>
        </Pressable>
      </View>

      {focusError ? <Text style={[styles.focusError, { color: colors.warn }]}>{focusError}</Text> : null}

      {/* Filter Tabs Scrollable */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterTabsWrap}>
        <Pressable
          onPress={() => setFilter('all')}
          style={[
            styles.filterTab,
            filter === 'all' && [styles.filterTabActive, { borderColor: colors.primary }],
          ]}>
          <Text
            style={[
              styles.filterTabText,
              { color: filter === 'all' ? colors.primary : colors.text.secondary },
            ]}>
            Semua
          </Text>
          <View
            style={[
              styles.filterCountBadge,
              { backgroundColor: filter === 'all' ? colors.primarySoft : colors.surface3 },
            ]}>
            <Text
              style={[
                styles.filterCountText,
                { color: filter === 'all' ? colors.primary : colors.text.subtle },
              ]}>
              {counts.all}
            </Text>
          </View>
        </Pressable>

        <Pressable
          onPress={() => setFilter('wait')}
          style={[
            styles.filterTab,
            filter === 'wait' && [styles.filterTabActive, { borderColor: colors.primary }],
          ]}>
          <Text
            style={[
              styles.filterTabText,
              { color: filter === 'wait' ? colors.primary : colors.text.secondary },
            ]}>
            Menunggu
          </Text>
          <View
            style={[
              styles.filterCountBadge,
              { backgroundColor: filter === 'wait' ? colors.warnSoft : colors.surface3 },
            ]}>
            <Text
              style={[
                styles.filterCountText,
                { color: filter === 'wait' ? colors.warn : colors.text.subtle },
              ]}>
              {counts.wait}
            </Text>
          </View>
        </Pressable>

        <Pressable
          onPress={() => setFilter('process')}
          style={[
            styles.filterTab,
            filter === 'process' && [styles.filterTabActive, { borderColor: colors.primary }],
          ]}>
          <Text
            style={[
              styles.filterTabText,
              { color: filter === 'process' ? colors.primary : colors.text.secondary },
            ]}>
            Diproses
          </Text>
          <View
            style={[
              styles.filterCountBadge,
              { backgroundColor: filter === 'process' ? colors.infoSoft : colors.surface3 },
            ]}>
            <Text
              style={[
                styles.filterCountText,
                { color: filter === 'process' ? colors.info : colors.text.subtle },
              ]}>
              {counts.process}
            </Text>
          </View>
        </Pressable>

        <Pressable
          onPress={() => setFilter('done')}
          style={[
            styles.filterTab,
            filter === 'done' && [styles.filterTabActive, { borderColor: colors.primary }],
          ]}>
          <Text
            style={[
              styles.filterTabText,
              { color: filter === 'done' ? colors.primary : colors.text.secondary },
            ]}>
            Selesai
          </Text>
          <View
            style={[
              styles.filterCountBadge,
              { backgroundColor: filter === 'done' ? colors.okSoft : colors.surface3 },
            ]}>
            <Text
              style={[
                styles.filterCountText,
                { color: filter === 'done' ? colors.ok : colors.text.subtle },
              ]}>
              {counts.done}
            </Text>
          </View>
        </Pressable>

        <Pressable
          onPress={() => setFilter('reject')}
          style={[
            styles.filterTab,
            filter === 'reject' && [styles.filterTabActive, { borderColor: colors.primary }],
          ]}>
          <Text
            style={[
              styles.filterTabText,
              { color: filter === 'reject' ? colors.primary : colors.text.secondary },
            ]}>
            Ditolak
          </Text>
          <View
            style={[
              styles.filterCountBadge,
              { backgroundColor: filter === 'reject' ? colors.errSoft : colors.surface3 },
            ]}>
            <Text
              style={[
                styles.filterCountText,
                { color: filter === 'reject' ? colors.err : colors.text.subtle },
              ]}>
              {counts.reject}
            </Text>
          </View>
        </Pressable>
      </ScrollView>

      {/* Sort Row */}
      <View style={styles.sortRow}>
        <View style={styles.sortPills}>
          <Pressable
            onPress={() => setSort('newest')}
            style={[
              styles.sortPill,
              sort === 'newest' && { backgroundColor: colors.text.primary },
            ]}>
            <Text
              style={[
                styles.sortPillText,
                { color: sort === 'newest' ? colors.background : colors.text.secondary },
              ]}>
              Terbaru
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setSort('oldest')}
            style={[
              styles.sortPill,
              sort === 'oldest' && { backgroundColor: colors.text.primary },
            ]}>
            <Text
              style={[
                styles.sortPillText,
                { color: sort === 'oldest' ? colors.background : colors.text.secondary },
              ]}>
              Terlama
            </Text>
          </Pressable>
        </View>

        <Text style={[styles.listCountText, { color: colors.text.subtle }]}>
          {filteredList.length} permohonan
        </Text>
      </View>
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
          style={({ pressed }) => [
            styles.retryBox,
            { backgroundColor: colors.surface, borderColor: colors.line },
            pressed && styles.pressed,
          ]}>
          <Text style={[styles.retryText, { color: colors.text.secondary }]}>
            {loadMoreError} Ketuk untuk coba lagi.
          </Text>
        </Pressable>
      ) : null}
      {loadingMore ? (
        <ActivityIndicator size="small" color={colors.primary} style={styles.moreSpinner} />
      ) : null}
    </View>
  );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <AppBar title="Riwayat" />
      <FlatList
        data={filteredList}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        ListHeaderComponent={listHeader}
        ListFooterComponent={listFooter}
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <EmptyView
              icon="document-text-outline"
              message="Belum ada permohonan"
              description={
                filter !== 'all'
                  ? 'Tidak ada permohonan dengan status filter ini.'
                  : 'Ajukan surat aktif kuliah atau surat keterangan lulus dengan tombol Buat di atas.'
              }
            />
          </View>
        }
        contentContainerStyle={[styles.content, { paddingBottom: bottomPad }]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        onEndReached={onEndReached}
        onEndReachedThreshold={0.5}
      />
    </SafeAreaView>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const meta = statusMeta(status);
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 2,
        paddingHorizontal: 8,
        borderRadius: 12,
        borderWidth: 1,
        backgroundColor: meta.bg,
        borderColor: meta.border,
        gap: 4,
      }}>
      <View style={{ width: 5, height: 5, borderRadius: 2.5, backgroundColor: meta.color }} />
      <Text style={{ fontSize: 11, fontWeight: '700', color: meta.color }}>{meta.label}</Text>
    </View>
  );
}

const makeStyles = (colors: typeof import('@/constants/theme').colors) =>
  StyleSheet.create({
    safe: { flex: 1 },
    content: {
      paddingHorizontal: spacing.xl,
      paddingTop: spacing.lg,
      paddingBottom: 100,
      flexGrow: 1,
    },
    screenHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.md,
    },
    heading: {
      fontSize: 20,
      fontWeight: '700',
      letterSpacing: -0.4,
    },
    sub: {
      fontSize: 13,
      marginTop: 2,
    },
    newButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: radius.md,
    },
    newButtonLabel: {
      fontSize: 13,
      fontWeight: '700',
      color: '#ffffff',
    },
    focusError: {
      fontSize: 12,
      marginBottom: spacing.sm,
    },
    filterTabsWrap: {
      flexDirection: 'row',
      gap: spacing.sm,
      paddingVertical: spacing.sm,
      marginBottom: spacing.sm,
    },
    filterTab: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 6,
      paddingHorizontal: 12,
      borderRadius: radius.md,
      borderBottomWidth: 2,
      borderColor: 'transparent',
      gap: 6,
    },
    filterTabActive: {
      borderBottomWidth: 2,
    },
    filterTabText: {
      fontSize: 13,
      fontWeight: '600',
    },
    filterCountBadge: {
      paddingHorizontal: 6,
      paddingVertical: 1,
      borderRadius: 10,
    },
    filterCountText: {
      fontSize: 11,
      fontWeight: '700',
    },
    sortRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.md,
      marginTop: spacing.xs,
    },
    sortPills: {
      flexDirection: 'row',
      gap: 6,
    },
    sortPill: {
      paddingVertical: 4,
      paddingHorizontal: 10,
      borderRadius: 14,
    },
    sortPillText: {
      fontSize: 11,
      fontWeight: '600',
    },
    listCountText: {
      fontSize: 12,
      fontWeight: '500',
    },
    card: {
      padding: spacing.lg,
      borderRadius: radius.md,
      borderWidth: 1,
      marginBottom: spacing.md,
    },
    cardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.xs,
    },
    cardId: {
      fontSize: 11,
      fontFamily: 'monospace',
      fontWeight: '600',
    },
    badge: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 2,
      paddingHorizontal: 8,
      borderRadius: 12,
      borderWidth: 1,
      gap: 4,
    },
    badgeDot: { width: 5, height: 5, borderRadius: 2.5 },
    badgeLabel: { fontSize: 11, fontWeight: '700' },
    cardTitle: {
      fontSize: 15,
      fontWeight: '700',
      marginBottom: spacing.xs,
    },
    cardMeta: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    metaText: { fontSize: 12 },
    dotSep: { fontSize: 12, marginHorizontal: 2 },
    pressed: { opacity: 0.8 },
    emptyWrap: {
      flex: 1,
      justifyContent: 'center',
      minHeight: 280,
    },
    footerWrap: {
      marginTop: spacing.lg,
    },
    retryBox: {
      padding: spacing.md,
      borderRadius: radius.md,
      borderWidth: 1,
      alignItems: 'center',
    },
    retryText: {
      fontSize: 12,
    },
    moreSpinner: {
      paddingVertical: spacing.md,
    },
  });
