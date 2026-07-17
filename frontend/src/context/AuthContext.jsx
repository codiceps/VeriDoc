import { createContext, useContext, useState, useCallback, useEffect } from 'react';
import api, { setOnUnauthorized, setTokenGetter } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [accessToken, setAccessToken] = useState(null);
  const [loading, setLoading] = useState(false);

  const logout = useCallback(() => {
    setUser(null);
    setAccessToken(null);
    window.location.href = '/login';
  }, []);

  useEffect(() => {
    setOnUnauthorized(logout);
    setTokenGetter(() => accessToken);
  }, [logout, accessToken]);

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

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
