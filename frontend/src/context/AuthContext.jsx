import { createContext, useContext, useState, useCallback, useEffect } from 'react';
import api, { setOnUnauthorized, setTokenGetter } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [accessToken, setAccessToken] = useState(null);
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);

  const logout = useCallback(() => {
    setUser(null);
    setAccessToken(null);
    window.location.href = '/login';
  }, []);

  useEffect(() => {
    setOnUnauthorized(logout);
    setTokenGetter(() => accessToken);
  }, [logout, accessToken]);

  useEffect(() => {
    const silentRefresh = async () => {
      // Skip silent refresh if user is already on the login page
      if (window.location.pathname === '/login') {
        setInitialLoading(false);
        return;
      }

      try {
        const res = await api.post('/auth/refresh');
        if (res.data && res.data.data) {
          const token = res.data.data.accessToken;
          
          // Since refresh only returns accessToken, we must fetch user data
          // Temporarily set token getter so /auth/me can use it
          setTokenGetter(() => token);
          
          const meRes = await api.get('/auth/me', {
            headers: { Authorization: `Bearer ${token}` }
          });
          
          if (meRes.data && meRes.data.data) {
            setAccessToken(token);
            setUser(meRes.data.data.user);
          }
        }
      } catch (err) {
        // Expected behavior when there is no valid refresh token (e.g. 401)
        if (err.response?.status !== 401) {
          console.error('Silent refresh failed:', err);
        }
      } finally {
        setInitialLoading(false);
      }
    };
    silentRefresh();
  }, []);

  const login = useCallback(async (email, password) => {
    setLoading(true);
    try {
      const res = await api.post('/auth/login', { email, password });
      const { accessToken: token, user: userData } = res.data.data;
      setAccessToken(token);
      setUser(userData);
      return userData.role;
    } finally {
      setLoading(false);
    }
  }, []);

  const value = { user, accessToken, loading, login, logout };

  if (initialLoading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', flexDirection: 'column' }}>
        <p>Memuat...</p>
      </div>
    );
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
