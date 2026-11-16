/**
 * Gateway push notification (Task 12.1B): dipasang sekali di RootNavigator
 * (di dalam tree guarded). Tugasnya:
 * 1. Behavior notifikasi foreground (banner + list + suara).
 * 2. Listener foreground → emit refresh pengajuan (layar berlangganan sendiri).
 * 3. Ketukan notifikasi (foreground/background/cold start) → buka detail
 *    pengajuan dari data.documentId, dengan dedupe per identifier dan antrian
 *    bila belum login (navigasi hanya saat guard authenticated aktif).
 */
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import * as Notifications from 'expo-notifications';

import { useAuth } from '@/auth/AuthContext';
import { emitPengajuanRefresh } from '@/notifications/pushEvents';

/** Payload push dari backend hanya { documentId, status }. */
type PushData = { documentId?: unknown; status?: unknown };

/** Id dokumen: UUID (schema.prisma: id String @default(uuid())). */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Behavior foreground: banner + list + suara (versi terpasang mendukung
// shouldShowBanner/shouldShowList; shouldShowAlert deprecated).
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/** documentId valid = string UUID; selain itu diabaikan (jangan navigasi). */
function extractDocumentId(data: unknown): string | null {
  const d = data as PushData | undefined;
  if (!d || typeof d.documentId !== 'string') return null;
  return UUID_RE.test(d.documentId) ? d.documentId : null;
}

export function NotificationGateway() {
  const { status } = useAuth();
  // Tujuan tertunda: diketuk saat belum login → dibuka setelah authenticated.
  const pendingIdRef = useRef<string | null>(null);
  // Dedupe ketukan: satu notification.request.identifier hanya dibuka sekali.
  const handledIdsRef = useRef<Set<string>>(new Set());

  const openDocument = (documentId: string) => {
    router.push(`/pengajuan/${documentId}` as never);
  };

  const handleResponse = (response: Notifications.NotificationResponse | null | undefined) => {
    if (!response) return;
    const identifier = response.notification?.request?.identifier;
    if (typeof identifier === 'string') {
      if (handledIdsRef.current.has(identifier)) return; // sudah diproses (cold start + listener)
      handledIdsRef.current.add(identifier);
    }
    const documentId = extractDocumentId(response.notification?.request?.content?.data);
    if (!documentId) return;
    if (status === 'authenticated') {
      openDocument(documentId);
    } else {
      pendingIdRef.current = documentId; // tunggu login
    }
  };

  // Listener ketukan saat aplikasi hidup (foreground/background).
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener(handleResponse);
    return () => sub.remove();
    // handleResponse membaca status terkini; status dibaca via ref-closure di sini
    // sengaja ikut render terbaru (bukan dependensi effect) agar listener tetap satu.
  });

  // Cold start: respons terakhir yang memicu aplikasi dibuka.
  useEffect(() => {
    let cancelled = false;
    void Notifications.getLastNotificationResponseAsync().then((response) => {
      if (!cancelled) handleResponse(response);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Buka tujuan tertunda setelah login sukses (guard authenticated aktif).
  useEffect(() => {
    if (status === 'authenticated' && pendingIdRef.current) {
      const documentId = pendingIdRef.current;
      pendingIdRef.current = null;
      openDocument(documentId);
    }
  }, [status]);

  // Foreground: refresh daftar pengajuan (dan detail terbuka) saat push masuk.
  useEffect(() => {
    const sub = Notifications.addNotificationReceivedListener((notification) => {
      const documentId = extractDocumentId(notification?.request?.content?.data);
      if (!documentId) return;
      emitPengajuanRefresh();
    });
    return () => sub.remove();
  }, []);

  return null;
}
