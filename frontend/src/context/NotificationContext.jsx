import { createContext, useContext, useEffect, useState, useRef, useMemo } from 'react';
import api from '../services/api';
import { useAuth } from './AuthContext';

const NotificationContext = createContext(null);

export function NotificationProvider({ children }) {
  const { user } = useAuth();
  const [toast, setToast] = useState(null); // { message, type }
  const [lastUpdate, setLastUpdate] = useState(null);

  const storageKey = user ? `veridoc_notifs_${user.id}` : null;
  const [notifications, setNotifications] = useState(() => {
    if (!user) return [];
    try {
      const saved = localStorage.getItem(`veridoc_notifs_${user.id}`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Sync notifications to localStorage
  useEffect(() => {
    if (storageKey) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(notifications));
      } catch {}
    }
  }, [notifications, storageKey]);

  // Initial sync from recent documents if user is mahasiswa, baak, or kaprodi
  useEffect(() => {
    if (!user || (user.role !== 'mahasiswa' && user.role !== 'baak' && user.role !== 'kaprodi')) return;

    let isMounted = true;
    const syncInitialDocs = async () => {
      try {
        const endpoint =
          user.role === 'baak'
            ? '/baak/applications?status=all'
            : user.role === 'kaprodi'
            ? '/kaprodi/applications?status=all'
            : '/applications';
        const res = await api.get(endpoint);
        const docs = res.data?.data?.documents || [];
        if (!isMounted) return;

        setNotifications((prev) => {
          const existingIds = new Set(prev.map((n) => n.id));
          const newItems = [];

          docs.forEach((doc) => {
            const typeName =
              doc.jenis_surat === 'surat_aktif_kuliah'
                ? 'Surat Aktif Kuliah'
                : doc.jenis_surat === 'skl'
                ? 'SKL'
                : 'Dokumen';
            const notifId = `${doc.id}-${doc.status}`;

            if (!existingIds.has(notifId)) {
              let title = '';
              let message = '';

              if (user.role === 'baak') {
                if (doc.status === 'PENDING_VERIFIKASI') {
                  title = 'Pengajuan Baru Masuk';
                  message = `Permohonan ${typeName} dari ${doc.user?.name || 'Mahasiswa'} menunggu verifikasi berkas.`;
                } else if (doc.status === 'PENDING_TTD') {
                  title = 'Diteruskan ke Kaprodi';
                  message = `Permohonan #${doc.id.slice(0, 8)} telah diverifikasi dan menunggu tanda tangan Kaprodi.`;
                } else if (doc.status === 'SELESAI') {
                  title = 'Dokumen Selesai';
                  message = `Permohonan #${doc.id.slice(0, 8)} telah selesai ditandatangani oleh Kaprodi.`;
                } else if (doc.status === 'DITOLAK') {
                  title = 'Permohonan Ditolak';
                  message = doc.rejection_reason
                    ? `Alasan: ${doc.rejection_reason}`
                    : `Permohonan #${doc.id.slice(0, 8)} ditolak.`;
                }
              } else if (user.role === 'kaprodi') {
                if (doc.status === 'PENDING_TTD') {
                  title = 'Perlu Tanda Tangan Digital';
                  message = `Permohonan ${typeName} dari ${doc.user?.name || 'Mahasiswa'} menunggu tanda tangan digital Anda.`;
                } else if (doc.status === 'SELESAI') {
                  title = 'Dokumen Selesai Ditandatangani';
                  message = `Permohonan #${doc.id.slice(0, 8)} (${typeName}) telah berhasil ditandatangani.`;
                } else if (doc.status === 'DITOLAK') {
                  title = 'Permohonan Dikembalikan/Ditolak';
                  message = doc.rejection_reason
                    ? `Alasan: ${doc.rejection_reason}`
                    : `Permohonan #${doc.id.slice(0, 8)} dikembalikan untuk revisi.`;
                }
              } else {
                if (doc.status === 'SELESAI') {
                  title = `${typeName} Selesai Ditandatangani`;
                  message = `Permohonan #${doc.id.slice(0, 8)} telah ditandatangani oleh Kaprodi dan siap diunduh.`;
                } else if (doc.status === 'PENDING_TTD') {
                  title = `${typeName} Disetujui BAAK`;
                  message = `Permohonan #${doc.id.slice(0, 8)} telah diverifikasi BAAK dan menunggu TTD Kaprodi.`;
                } else if (doc.status === 'DITOLAK') {
                  title = `${typeName} Ditolak`;
                  message = doc.rejection_reason
                    ? `Alasan: ${doc.rejection_reason}`
                    : `Permohonan #${doc.id.slice(0, 8)} ditolak. Silakan periksa catatan revisi.`;
                }
              }

              if (title) {
                newItems.push({
                  id: notifId,
                  documentId: doc.id,
                  title,
                  message,
                  status: doc.status,
                  timestamp: doc.updated_at || doc.created_at,
                  read: prev.length > 0, // mark existing as read if user already has notifs
                });
              }
            }
          });

          if (newItems.length > 0) {
            return [...newItems, ...prev];
          }
          return prev;
        });
      } catch (err) {
        // ignore offline / sync failure
      }
    };

    syncInitialDocs();
    return () => {
      isMounted = false;
    };
  }, [user]);

  const esRef = useRef(null);
  const reconnectTimeoutRef = useRef(null);

  useEffect(() => {
    if (!user) {
      if (esRef.current) {
        esRef.current.close();
        esRef.current = null;
      }
      return;
    }

    let isSubscribed = true;

    const connectSSE = async () => {
      try {
        const res = await api.get('/notifications/stream-token');
        const token = res.data.data.token;

        if (!isSubscribed) return;

        const apiUrl = import.meta.env.VITE_API_URL || '/api';
        const es = new EventSource(`${apiUrl}/notifications/stream?token=${token}`);
        esRef.current = es;

        es.onmessage = (event) => {
          const data = JSON.parse(event.data);

          if (data.type === 'connected') return;

          if (data.type === 'status_change') {
            setLastUpdate(data.timestamp);

            let title = 'Pembaruan Dokumen';
            let msg = `Status dokumen #${data.document_id.slice(0, 8)} berubah menjadi ${data.new_status}`;

            if (data.new_status === 'SELESAI') {
              title = 'Dokumen Selesai Ditandatangani';
              msg = `Dokumen #${data.document_id.slice(0, 8)} telah ditandatangani digital oleh Kaprodi dan siap diunduh.`;
            } else if (data.new_status === 'PENDING_TTD') {
              title = 'Dokumen Disetujui BAAK';
              msg = `Dokumen #${data.document_id.slice(0, 8)} diverifikasi BAAK dan diteruskan ke Kaprodi.`;
            } else if (data.new_status === 'DITOLAK') {
              title = 'Dokumen Ditolak';
              msg = `Dokumen #${data.document_id.slice(0, 8)} ditolak. Silakan periksa catatan revisi.`;
            } else if (data.new_status === 'PENDING_VERIFIKASI') {
              title = 'Permohonan Baru';
              msg = `Permohonan dokumen #${data.document_id.slice(0, 8)} menunggu verifikasi.`;
            }

            showToast(msg, data.new_status === 'SELESAI' ? 'success' : data.new_status === 'DITOLAK' ? 'danger' : 'info');

            // Add to notification list
            setNotifications((prev) => [
              {
                id: `${data.document_id}-${data.new_status}-${Date.now()}`,
                documentId: data.document_id,
                title,
                message: msg,
                status: data.new_status,
                timestamp: data.timestamp || new Date().toISOString(),
                read: false,
              },
              ...prev,
            ]);
          }
        };

        es.onerror = (err) => {
          es.close();
          if (isSubscribed) {
            reconnectTimeoutRef.current = setTimeout(connectSSE, 3000);
          }
        };
      } catch (err) {
        if (isSubscribed) {
          reconnectTimeoutRef.current = setTimeout(connectSSE, 5000);
        }
      }
    };

    connectSSE();

    return () => {
      isSubscribed = false;
      if (esRef.current) {
        esRef.current.close();
        esRef.current = null;
      }
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
    };
  }, [user]);

  const showToast = (message, type = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 5000);
  };

  const markAsRead = (id) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  const markAllAsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const clearNotifications = () => {
    setNotifications([]);
  };

  const unreadCount = useMemo(() => {
    return notifications.filter((n) => !n.read).length;
  }, [notifications]);

  return (
    <NotificationContext.Provider
      value={{
        lastUpdate,
        showToast,
        notifications,
        unreadCount,
        markAsRead,
        markAllAsRead,
        clearNotifications,
      }}
    >
      {children}
      {toast && (
        <div
          style={{
            position: 'fixed',
            bottom: '1rem',
            right: '1rem',
            zIndex: 300,
            backgroundColor:
              toast.type === 'success'
                ? 'var(--success-color, #2E7D4F)'
                : toast.type === 'danger'
                ? 'var(--danger-color, #B3261E)'
                : 'var(--primary-color, #1A56DB)',
            color: 'white',
            padding: '0.85rem 1.25rem',
            borderRadius: '10px',
            boxShadow: '0 10px 25px -5px rgba(0,0,0,0.25)',
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            animation: 'slideUp 0.3s ease-out forwards',
            maxWidth: '380px',
          }}
        >
          <svg style={{ width: '20px', height: '20px', flexShrink: 0 }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span style={{ fontSize: '0.845rem', fontWeight: 500 }}>{toast.message}</span>

          <style>{`
            @keyframes slideUp {
              from { transform: translateY(100%); opacity: 0; }
              to { transform: translateY(0); opacity: 1; }
            }
          `}</style>
        </div>
      )}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  return useContext(NotificationContext);
}
