import { createContext, useContext, useEffect, useState, useRef } from 'react';
import api from '../services/api';
import { useAuth } from './AuthContext';

const NotificationContext = createContext(null);

export function NotificationProvider({ children }) {
  const { user } = useAuth();
  const [toast, setToast] = useState(null); // { message, type }
  const [lastUpdate, setLastUpdate] = useState(null);
  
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
        // Fetch short-lived token
        const res = await api.get('/notifications/stream-token');
        const token = res.data.data.token;
        
        if (!isSubscribed) return;

        const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';
        const es = new EventSource(`${apiUrl}/notifications/stream?token=${token}`);
        esRef.current = es;

        es.onmessage = (event) => {
          console.log('>>> SSE Raw Event Received:', event.data);
          const data = JSON.parse(event.data);
          
          if (data.type === 'connected') {
            console.log('>>> SSE connected');
            return;
          }

          if (data.type === 'status_change') {
            console.log('>>> SSE status_change received:', data);
            setLastUpdate(data.timestamp);
            let msg = `Status dokumen ${data.document_id} berubah menjadi ${data.new_status}`;
            if (user.role === 'baak' && data.new_status === 'PENDING_VERIFIKASI') {
              msg = `Ada permohonan baru menunggu verifikasi`;
            } else if (user.role === 'kaprodi' && data.new_status === 'PENDING_TTD') {
              msg = `Ada dokumen baru menunggu persetujuan`;
            }
            console.log('>>> SSE showing toast:', msg);
            showToast(msg);
          }
        };

        es.onerror = (err) => {
          console.error('SSE Error', err);
          es.close();
          if (isSubscribed) {
            // Wait a bit before reconnecting
            reconnectTimeoutRef.current = setTimeout(connectSSE, 3000);
          }
        };
      } catch (err) {
        console.error('Failed to connect to SSE', err);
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

  return (
    <NotificationContext.Provider value={{ lastUpdate, showToast }}>
      {children}
      {toast && (
        <div style={{
          position: 'fixed',
          bottom: '1rem',
          right: '1rem',
          zIndex: 50,
          backgroundColor: 'var(--primary-color)',
          color: 'white',
          padding: '1rem 1.5rem',
          borderRadius: 'var(--radius-md)',
          boxShadow: 'var(--shadow-lg)',
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem',
          animation: 'slideUp 0.3s ease-out forwards'
        }}>
          <svg style={{ width: '24px', height: '24px', color: '#E0E7FF' }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span style={{ fontSize: '0.875rem', fontWeight: 500 }}>{toast.message}</span>
          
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
