import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { listMyDocuments, type DocumentSummary } from '@/api/documents';
import { AppBar } from '@/components/AppBar';
import { ErrorView } from '@/components/ErrorView';
import { LoadingView } from '@/components/LoadingView';
import { JENIS_SURAT_LABELS } from '@/constants/applicationForm';
import { radius, spacing } from '@/constants/theme';
import { useTheme } from '@/theme/ThemeProvider';
import { mapApiError } from '@/utils/apiError';
import { formatDateIndo, statusMeta } from '@/utils/documentStatus';

type FilterChip = 'wait' | 'process' | 'done' | 'reject';

export default function CariScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const insets = useSafeAreaInsets();
  const bottomPad = 100 + insets.bottom;

  const [query, setQuery] = useState('');
  const [selectedChip, setSelectedChip] = useState<FilterChip | null>(null);
  const [documents, setDocuments] = useState<DocumentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mountedRef = useRef(true);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const data = await listMyDocuments();
      if (mountedRef.current) {
        setDocuments(data.documents);
        setError(null);
      }
    } catch (err) {
      if (mountedRef.current) {
        setError(mapApiError(err));
      }
    } finally {
      if (mountedRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      mountedRef.current = true;
      void load();
      return () => {
        mountedRef.current = false;
      };
    }, [load])
  );

  const filtered = useMemo(() => {
    let arr = documents;

    // Filter by quick chip status
    if (selectedChip === 'wait') {
      arr = arr.filter((d) => d.status === 'PENDING_VERIFIKASI');
    } else if (selectedChip === 'process') {
      arr = arr.filter((d) => d.status === 'PENDING_TTD');
    } else if (selectedChip === 'done') {
      arr = arr.filter((d) => d.status === 'SELESAI');
    } else if (selectedChip === 'reject') {
      arr = arr.filter((d) => d.status === 'DITOLAK');
    }

    // Filter by query
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      arr = arr.filter((d) => {
        const idMatch = d.id.toLowerCase().includes(q);
        const label = (JENIS_SURAT_LABELS[d.jenis_surat as keyof typeof JENIS_SURAT_LABELS] || d.jenis_surat).toLowerCase();
        const typeMatch = label.includes(q);
        const purpose = String((d.data_fields as Record<string, unknown>)?.tujuan || (d.data_fields as Record<string, unknown>)?.keperluan || '').toLowerCase();
        const purposeMatch = purpose.includes(q);
        return idMatch || typeMatch || purposeMatch;
      });
    }

    return arr;
  }, [documents, selectedChip, query]);

  const toggleChip = (chip: FilterChip) => {
    setSelectedChip((prev) => (prev === chip ? null : chip));
  };

  const renderItem = ({ item }: { item: DocumentSummary }) => {
    const meta = statusMeta(item.status);
    const purpose = String((item.data_fields as Record<string, unknown>)?.tujuan || (item.data_fields as Record<string, unknown>)?.keperluan || '');
    const title = JENIS_SURAT_LABELS[item.jenis_surat as keyof typeof JENIS_SURAT_LABELS] || item.jenis_surat;

    return (
      <Pressable
        onPress={() => router.push(`/pengajuan/${item.id}` as never)}
        style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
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
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <AppBar title="Cari" />

      <View style={styles.header}>
        <Text style={[styles.screenHeading, { color: colors.text.primary }]}>Cari Permohonan</Text>
        <Text style={[styles.screenDesc, { color: colors.text.secondary }]}>
          Temukan surat berdasarkan nomor, jenis, atau keperluan.
        </Text>

        <View style={[styles.searchBox, { backgroundColor: colors.surface, borderColor: colors.line }]}>
          <Ionicons name="search-outline" size={18} color={colors.text.subtle} style={styles.searchIcon} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Cari nomor, jenis, atau keperluan..."
            placeholderTextColor={colors.text.subtle}
            style={[styles.searchInput, { color: colors.text.primary }]}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {query.length > 0 ? (
            <Pressable onPress={() => setQuery('')} hitSlop={8} style={styles.clearBtn}>
              <Ionicons name="close-circle" size={18} color={colors.text.subtle} />
            </Pressable>
          ) : null}
        </View>

        {/* Quick Filter Chips */}
        <View style={styles.chipsRow}>
          <Pressable
            onPress={() => toggleChip('wait')}
            style={[
              styles.chip,
              { backgroundColor: selectedChip === 'wait' ? colors.text.primary : colors.surface, borderColor: colors.line },
            ]}>
            <View style={[styles.chipDot, { backgroundColor: colors.warn }]} />
            <Text
              style={[
                styles.chipText,
                { color: selectedChip === 'wait' ? colors.background : colors.text.secondary },
              ]}>
              Menunggu
            </Text>
          </Pressable>

          <Pressable
            onPress={() => toggleChip('process')}
            style={[
              styles.chip,
              { backgroundColor: selectedChip === 'process' ? colors.text.primary : colors.surface, borderColor: colors.line },
            ]}>
            <View style={[styles.chipDot, { backgroundColor: colors.info }]} />
            <Text
              style={[
                styles.chipText,
                { color: selectedChip === 'process' ? colors.background : colors.text.secondary },
              ]}>
              Diproses
            </Text>
          </Pressable>

          <Pressable
            onPress={() => toggleChip('done')}
            style={[
              styles.chip,
              { backgroundColor: selectedChip === 'done' ? colors.text.primary : colors.surface, borderColor: colors.line },
            ]}>
            <View style={[styles.chipDot, { backgroundColor: colors.ok }]} />
            <Text
              style={[
                styles.chipText,
                { color: selectedChip === 'done' ? colors.background : colors.text.secondary },
              ]}>
              Selesai
            </Text>
          </Pressable>

          <Pressable
            onPress={() => toggleChip('reject')}
            style={[
              styles.chip,
              { backgroundColor: selectedChip === 'reject' ? colors.text.primary : colors.surface, borderColor: colors.line },
            ]}>
            <View style={[styles.chipDot, { backgroundColor: colors.err }]} />
            <Text
              style={[
                styles.chipText,
                { color: selectedChip === 'reject' ? colors.background : colors.text.secondary },
              ]}>
              Ditolak
            </Text>
          </Pressable>
        </View>
      </View>

      {loading && !refreshing ? (
        <LoadingView />
      ) : error ? (
        <ErrorView message={error} onRetry={() => load()} />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={[styles.listContent, { paddingBottom: bottomPad }]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => load(true)}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <View style={[styles.emptyIconCircle, { backgroundColor: colors.surface2 }]}>
                <Ionicons name="search-outline" size={32} color={colors.text.subtle} />
              </View>
              <Text style={[styles.emptyTitle, { color: colors.text.primary }]}>Tidak ada hasil</Text>
              <Text style={[styles.emptyDesc, { color: colors.text.secondary }]}>
                {query || selectedChip
                  ? 'Coba kata kunci lain atau bersihkan filter di atas.'
                  : 'Belum ada permohonan yang terdaftar.'}
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const makeStyles = (colors: typeof import('@/constants/theme').colors) =>
  StyleSheet.create({
    safe: { flex: 1 },
    header: {
      paddingHorizontal: spacing.xl,
      paddingTop: spacing.lg,
      paddingBottom: spacing.md,
    },
    screenHeading: { fontSize: 20, fontWeight: '700', letterSpacing: -0.4 },
    screenDesc: { fontSize: 13, marginTop: 2, marginBottom: spacing.lg },
    searchBox: {
      flexDirection: 'row',
      alignItems: 'center',
      borderWidth: 1,
      borderRadius: radius.md,
      paddingHorizontal: spacing.md,
      height: 44,
    },
    searchIcon: { marginRight: spacing.sm },
    searchInput: { flex: 1, fontSize: 14, height: 44 },
    clearBtn: { padding: spacing.xs },
    chipsRow: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginTop: spacing.md,
    },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 6,
      paddingHorizontal: 10,
      borderRadius: 16,
      borderWidth: 1,
      gap: 5,
    },
    chipDot: { width: 6, height: 6, borderRadius: 3 },
    chipText: { fontSize: 12, fontWeight: '600' },
    listContent: {
      paddingHorizontal: spacing.xl,
      paddingTop: spacing.sm,
      paddingBottom: 100,
    },
    card: {
      padding: spacing.lg,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.surface,
      marginBottom: spacing.md,
    },
    cardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.xs,
    },
    cardId: { fontSize: 11, fontFamily: 'monospace', fontWeight: '600' },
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
    cardTitle: { fontSize: 15, fontWeight: '700', marginBottom: spacing.xs },
    cardMeta: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    metaText: { fontSize: 12 },
    dotSep: { fontSize: 12, marginHorizontal: 2 },
    pressed: { opacity: 0.8 },
    emptyContainer: {
      alignItems: 'center',
      paddingTop: 60,
      paddingHorizontal: spacing.xxl,
    },
    emptyIconCircle: {
      width: 64,
      height: 64,
      borderRadius: 32,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.md,
    },
    emptyTitle: { fontSize: 16, fontWeight: '700', marginBottom: 4 },
    emptyDesc: { fontSize: 13, textAlign: 'center', lineHeight: 18 },
  });
