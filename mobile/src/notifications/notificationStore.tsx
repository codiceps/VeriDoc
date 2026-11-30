import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { useAuth } from '@/auth/AuthContext';
import { useMyDocuments } from '@/data/myDocumentsStore';

export type AppNotificationStatus = 'SELESAI' | 'PENDING_TTD' | 'DITOLAK';

export type AppNotification = {
  id: string;
  documentId: string;
  title: string;
  message: string;
  status: AppNotificationStatus;
  timestamp: string;
  read: boolean;
};

type PersistedState = {
  enabled: boolean;
  readBefore: number;
  readIds: string[];
  clearedBefore: number;
  clearedIds: string[];
};

const EMPTY_PERSISTED: PersistedState = {
  enabled: true,
  readBefore: 0,
  readIds: [],
  clearedBefore: 0,
  clearedIds: [],
};

const MAX_STORED_IDS = 40;

type NotificationContextValue = {
  enabled: boolean;
  setEnabled: (next: boolean) => void;
  notifications: AppNotification[];
  unreadCount: number;
  refreshing: boolean;
  refresh: () => Promise<void>;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
  clearNotifications: () => void;
};

const NotificationContext = createContext<NotificationContextValue | null>(null);

function storageKeyFor(userId: string): string {
  const safe = userId.replace(/[^a-zA-Z0-9._-]/g, '_');
  return `veridoc_notif_state_${safe}`;
}

function parseTimestampMs(iso: string | null | undefined): number {
  if (!iso) return 0;
  const t = Date.parse(iso);
  return Number.isNaN(t) ? 0 : t;
}

export function formatNotifRelativeTime(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const diffMs = Date.now() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);

  if (diffSec < 60) return 'Baru saja';
  if (diffMin < 60) return `${diffMin} mnt lalu`;
  if (diffHour < 24) return `${diffHour} jam lalu`;
  if (diffDay < 7) return `${diffDay} hr lalu`;

  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return `${date.getDate()} ${months[date.getMonth()]}`;
}

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { user, status: authStatus } = useAuth();
  const { documents, refreshing, refresh, ensureFresh } = useMyDocuments();
  const [persistedEntry, setPersistedEntry] = useState<{
    userId: string | null;
    state: PersistedState;
  }>({ userId: null, state: EMPTY_PERSISTED });

  const userId = user?.id ? String(user.id) : null;
  const persisted =
    userId && persistedEntry.userId === userId ? persistedEntry.state : EMPTY_PERSISTED;

  // Muat status baca/bersihkan dari SecureStore saat akun aktif.
  useEffect(() => {
    if (!userId || authStatus !== 'authenticated') {
      return;
    }

    let active = true;
    // Pastikan daftar dokumen termuat agar badge notifikasi langsung terisi.
    ensureFresh();

    void (async () => {
      try {
        const raw = await SecureStore.getItemAsync(storageKeyFor(userId));
        if (!active) return;
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<PersistedState>;
          setPersistedEntry({
            userId,
            state: {
              enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : true,
              readBefore: typeof parsed.readBefore === 'number' ? parsed.readBefore : 0,
              readIds: Array.isArray(parsed.readIds) ? parsed.readIds.slice(-MAX_STORED_IDS) : [],
              clearedBefore: typeof parsed.clearedBefore === 'number' ? parsed.clearedBefore : 0,
              clearedIds: Array.isArray(parsed.clearedIds)
                ? parsed.clearedIds.slice(-MAX_STORED_IDS)
                : [],
            },
          });
        } else {
          setPersistedEntry({ userId, state: EMPTY_PERSISTED });
        }
      } catch {
        if (active) setPersistedEntry({ userId, state: EMPTY_PERSISTED });
      }
    })();

    return () => {
      active = false;
    };
  }, [userId, authStatus, ensureFresh]);

  const savePersisted = useCallback(
    (next: PersistedState) => {
      if (!userId) return;
      setPersistedEntry({ userId, state: next });
      void SecureStore.setItemAsync(storageKeyFor(userId), JSON.stringify(next)).catch(() => {});
    },
    [userId],
  );

  // Turunkan feed notifikasi dari daftar dokumen mahasiswa (paritas NotificationContext.jsx web).
  const notifications = useMemo<AppNotification[]>(() => {
    if (authStatus !== 'authenticated') return [];

    const readSet = new Set(persisted.readIds);
    const clearedSet = new Set(persisted.clearedIds);
    const items: AppNotification[] = [];

    for (const doc of documents) {
      const typeName =
        doc.jenis_surat === 'surat_aktif_kuliah'
          ? 'Surat Aktif Kuliah'
          : doc.jenis_surat === 'skl'
            ? 'SKL'
            : 'Dokumen';

      let title = '';
      let message = '';
      let status: AppNotificationStatus | null = null;

      if (doc.status === 'SELESAI') {
        status = 'SELESAI';
        title = `${typeName} Selesai Ditandatangani`;
        message = `Permohonan #${doc.id.slice(0, 8)} telah ditandatangani oleh Kaprodi dan siap diunduh.`;
      } else if (doc.status === 'PENDING_TTD') {
        status = 'PENDING_TTD';
        title = `${typeName} Disetujui BAAK`;
        message = `Permohonan #${doc.id.slice(0, 8)} telah diverifikasi BAAK dan menunggu TTD Kaprodi.`;
      } else if (doc.status === 'DITOLAK') {
        status = 'DITOLAK';
        title = `${typeName} Ditolak`;
        message = doc.rejection_reason
          ? `Alasan: ${doc.rejection_reason}`
          : `Permohonan #${doc.id.slice(0, 8)} ditolak. Silakan periksa catatan revisi.`;
      }

      if (!status || !title) continue;

      const id = `${doc.id}-${status}`;
      const timestamp = doc.updated_at || doc.created_at;
      const tsMs = parseTimestampMs(timestamp);

      if (clearedSet.has(id) || (persisted.clearedBefore > 0 && tsMs <= persisted.clearedBefore)) {
        continue;
      }

      const isRead =
        readSet.has(id) || (persisted.readBefore > 0 && tsMs <= persisted.readBefore);

      items.push({
        id,
        documentId: doc.id,
        title,
        message,
        status,
        timestamp,
        read: isRead,
      });
    }

    items.sort((a, b) => parseTimestampMs(b.timestamp) - parseTimestampMs(a.timestamp));
    return items;
  }, [authStatus, documents, persisted]);

  const enabled = persisted.enabled;

  const setEnabled = useCallback(
    (nextEnabled: boolean) => {
      savePersisted({
        ...persisted,
        enabled: nextEnabled,
      });
      if (nextEnabled) {
        void Notifications.requestPermissionsAsync().catch(() => {});
      }
    },
    [persisted, savePersisted],
  );

  const unreadCount = useMemo(
    () => (enabled ? notifications.reduce((acc, item) => acc + (item.read ? 0 : 1), 0) : 0),
    [enabled, notifications],
  );

  const markAsRead = useCallback(
    (id: string) => {
      if (persisted.readIds.includes(id)) return;
      const next: PersistedState = {
        ...persisted,
        readIds: [...persisted.readIds, id].slice(-MAX_STORED_IDS),
      };
      savePersisted(next);
    },
    [persisted, savePersisted],
  );

  const markAllAsRead = useCallback(() => {
    const maxTs = notifications.reduce(
      (max, item) => Math.max(max, parseTimestampMs(item.timestamp)),
      Date.now(),
    );
    const next: PersistedState = {
      ...persisted,
      readBefore: Math.max(persisted.readBefore, maxTs),
      readIds: [],
    };
    savePersisted(next);
  }, [notifications, persisted, savePersisted]);

  const clearNotifications = useCallback(() => {
    const maxTs = notifications.reduce(
      (max, item) => Math.max(max, parseTimestampMs(item.timestamp)),
      Date.now(),
    );
    const next: PersistedState = {
      ...persisted,
      clearedBefore: Math.max(persisted.clearedBefore, maxTs),
      clearedIds: [],
      readBefore: Math.max(persisted.readBefore, maxTs),
      readIds: [],
    };
    savePersisted(next);
  }, [notifications, persisted, savePersisted]);

  const value = useMemo<NotificationContextValue>(
    () => ({
      enabled,
      setEnabled,
      notifications,
      unreadCount,
      refreshing,
      refresh,
      markAsRead,
      markAllAsRead,
      clearNotifications,
    }),
    [enabled, setEnabled, notifications, unreadCount, refreshing, refresh, markAsRead, markAllAsRead, clearNotifications],
  );

  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
}

export function useNotificationFeed(): NotificationContextValue {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error('useNotificationFeed harus dipanggil di dalam NotificationProvider');
  }
  return ctx;
}
