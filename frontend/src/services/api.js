import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3001/api',
  withCredentials: true,
});

let _onUnauthorized = null;
let _getToken = null;

export function setOnUnauthorized(handler) {
  _onUnauthorized = handler;
}

export function setTokenGetter(getter) {
  _getToken = getter;
}

api.interceptors.request.use(
  (config) => {
    if (_getToken) {
      const token = _getToken();
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    return config;
  },
  (error) => Promise.reject(error),
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && _onUnauthorized) {
      const url = error.config.url;
      // Do not trigger global logout for auth requests (login, refresh, me)
      if (!url.startsWith('/auth/')) {
        _onUnauthorized();
      }
    }
    return Promise.reject(error);
  },
);

export default api;
