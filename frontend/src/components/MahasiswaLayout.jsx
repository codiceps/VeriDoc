import { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import api from '../services/api';
import '../veridoc-mahasiswa.css';

export default function MahasiswaLayout({ children }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const {
    showToast,
    notifications = [],
    unreadCount = 0,
    markAsRead,
    markAllAsRead,
    clearNotifications,
  } = useNotifications();

  // ── Theme State ──
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem('svd-theme');
      if (saved) return saved;
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('svd-theme', theme);
    } catch {}
  }, [theme]);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    showToast(next === 'dark' ? 'Mode gelap aktif' : 'Mode terang aktif', 'info');
  };

  // ── User Dropdown & Notification Dropdown ──
  const [menuOpen, setMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const menuRef = useRef(null);
  const notifRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const formatRelativeTime = (dateString) => {
    if (!dateString) return '';
    try {
      const date = new Date(dateString);
      const now = new Date();
      const diffMs = now - date;
      const diffSec = Math.floor(diffMs / 1000);
      const diffMin = Math.floor(diffSec / 60);
      const diffHour = Math.floor(diffMin / 60);
      const diffDay = Math.floor(diffHour / 24);

      if (diffSec < 60) return 'Baru saja';
      if (diffMin < 60) return `${diffMin} mnt lalu`;
      if (diffHour < 24) return `${diffHour} jam lalu`;
      if (diffDay < 7) return `${diffDay} hr lalu`;
      return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
    } catch {
      return '';
    }
  };

  const handleNotificationClick = (item) => {
    if (!item.read && markAsRead) {
      markAsRead(item.id);
    }
    setNotifOpen(false);
    if (item.documentId) {
      navigate(`/mahasiswa/applications/${item.documentId}`);
    }
  };

  const handleLogout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {}
    logout();
  };

  // ── Command Palette (⌘K) ──
  const [cmdkOpen, setCmdkOpen] = useState(false);
  const [cmdkQuery, setCmdkQuery] = useState('');
  const [cmdkSelected, setCmdkSelected] = useState(0);
  const cmdkInputRef = useRef(null);

  const COMMANDS = [
    {
      id: 'ajukan_aktif',
      icon: 'plus',
      label: 'Ajukan Surat Aktif Kuliah',
      hint: 'Baru',
      run: () => navigate('/mahasiswa/applications/new?type=surat_aktif_kuliah'),
    },
    {
      id: 'ajukan_skl',
      icon: 'cap',
      label: 'Ajukan Surat Keterangan Lulus (SKL)',
      hint: 'SKL',
      run: () => navigate('/mahasiswa/applications/new?type=skl'),
    },
    {
      id: 'list',
      icon: 'list',
      label: 'Lihat daftar permohonan',
      hint: 'Permohonan',
      run: () => navigate('/mahasiswa/applications'),
    },
    {
      id: 'dashboard',
      icon: 'home',
      label: 'Kembali ke Dashboard',
      hint: 'Beranda',
      run: () => navigate('/mahasiswa/dashboard'),
    },
    {
      id: 'theme',
      icon: 'theme',
      label: 'Ganti tema terang / gelap',
      hint: 'Tampilan',
      run: toggleTheme,
    },
    {
      id: 'logout',
      icon: 'out',
      label: 'Keluar dari akun',
      hint: 'Akun',
      run: handleLogout,
    },
  ];

  const filteredCommands = cmdkQuery.trim()
    ? COMMANDS.filter((c) => c.label.toLowerCase().includes(cmdkQuery.toLowerCase()))
    : COMMANDS;

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdkOpen((prev) => !prev);
        setCmdkQuery('');
        setCmdkSelected(0);
      }
      if (cmdkOpen) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setCmdkOpen(false);
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          setCmdkSelected((prev) => (prev + 1) % Math.max(1, filteredCommands.length));
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          setCmdkSelected((prev) => (prev - 1 + filteredCommands.length) % Math.max(1, filteredCommands.length));
        } else if (e.key === 'Enter') {
          e.preventDefault();
          const target = filteredCommands[cmdkSelected];
          if (target) {
            setCmdkOpen(false);
            target.run();
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [cmdkOpen, filteredCommands, cmdkSelected]);

  useEffect(() => {
    if (cmdkOpen) {
      setTimeout(() => cmdkInputRef.current?.focus(), 50);
    }
  }, [cmdkOpen]);

  // Initials
  const initials = user?.name
    ? user.name
        .split(' ')
        .map((n) => n[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : 'M';

  // Navigation active checkers
  const isDashboard = location.pathname === '/mahasiswa/dashboard';
  const isPermohonan =
    location.pathname === '/mahasiswa/applications' ||
    (location.pathname.startsWith('/mahasiswa/applications/') &&
      location.pathname !== '/mahasiswa/applications/new');
  const isAjukan = location.pathname === '/mahasiswa/applications/new';

  return (
    <div className="svd-app-wrapper">
      {/* ══ Header ══ */}
      <header className="svd-header">
        <div className="svd-header-inner">
          <Link className="svd-logo" to="/mahasiswa/dashboard">
            <span className="svd-logo-mark">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
                <path d="M9 12l2 2 4-4"/>
              </svg>
            </span>
            VeriDoc
          </Link>

          <nav className="svd-nav" aria-label="Navigasi Utama">
            <Link to="/mahasiswa/dashboard" className={isDashboard ? 'active' : ''}>
              Dashboard
            </Link>
            <Link to="/mahasiswa/applications" className={isPermohonan ? 'active' : ''}>
              Permohonan
            </Link>
            <Link to="/mahasiswa/applications/new" className={isAjukan ? 'active' : ''}>
              Ajukan
            </Link>
          </nav>

          <div className="svd-header-right">
            <button
              className="svd-search-btn"
              type="button"
              onClick={() => {
                setCmdkOpen(true);
                setCmdkQuery('');
                setCmdkSelected(0);
              }}
              aria-label="Buka pencarian"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <circle cx="11" cy="11" r="7"/><path d="M20 20l-3.2-3.2"/>
              </svg>
              <span>Cari…</span>
              <span className="svd-kbd">⌘K</span>
            </button>

            <button
              className="svd-iconbtn"
              type="button"
              onClick={toggleTheme}
              aria-label="Ganti tema"
              title={theme === 'dark' ? 'Mode terang' : 'Mode gelap'}
            >
              {theme === 'dark' ? (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="4.2"/>
                  <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>
                </svg>
              ) : (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
                </svg>
              )}
            </button>

            {/* Notification Popover */}
            <div className="svd-notif-wrap" ref={notifRef}>
              <button
                className="svd-iconbtn"
                type="button"
                onClick={() => {
                  setNotifOpen((prev) => !prev);
                  setMenuOpen(false);
                }}
                aria-label={`Notifikasi (${unreadCount} belum dibaca)`}
                title="Notifikasi"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
                  <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
                </svg>
                {unreadCount > 0 ? (
                  <span className="svd-notif-badge">{unreadCount > 9 ? '9+' : unreadCount}</span>
                ) : (
                  <span className="svd-dot" style={{ background: 'var(--ok)' }} title="Realtime aktif" />
                )}
              </button>

              {notifOpen && (
                <div className="svd-notif-dropdown">
                  <div className="svd-notif-header">
                    <div className="svd-notif-header-title">
                      <span>Notifikasi</span>
                      {unreadCount > 0 && (
                        <span className="svd-notif-counter-pill">{unreadCount} baru</span>
                      )}
                    </div>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        className="svd-notif-mark-read"
                        onClick={() => markAllAsRead && markAllAsRead()}
                      >
                        Tandai dibaca
                      </button>
                    )}
                  </div>

                  <div className="svd-notif-list">
                    {notifications.length === 0 ? (
                      <div className="svd-notif-empty">
                        <div className="svd-notif-empty-icon">
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
                            <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
                          </svg>
                        </div>
                        <div className="svd-notif-empty-title">Belum ada notifikasi</div>
                        <div className="svd-notif-empty-desc">
                          Pemberitahuan perubahan status permohonan surat akan muncul secara live di sini.
                        </div>
                      </div>
                    ) : (
                      notifications.map((item) => {
                        const isSelesai = item.status === 'SELESAI';
                        const isDitolak = item.status === 'DITOLAK';
                        const iconClass = isSelesai ? 'selesai' : isDitolak ? 'ditolak' : 'pending';

                        return (
                          <button
                            key={item.id}
                            type="button"
                            className={`svd-notif-item ${!item.read ? 'unread' : ''}`}
                            onClick={() => handleNotificationClick(item)}
                          >
                            <div className={`svd-notif-icon ${iconClass}`}>
                              {isSelesai ? (
                                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                  <polyline points="20 6 9 17 4 12"/>
                                </svg>
                              ) : isDitolak ? (
                                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                  <line x1="18" y1="6" x2="6" y2="18"/>
                                  <line x1="6" y1="6" x2="18" y2="18"/>
                                </svg>
                              ) : (
                                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                  <circle cx="12" cy="12" r="9"/>
                                  <polyline points="12 7 12 12 15 14"/>
                                </svg>
                              )}
                            </div>
                            <div className="svd-notif-body">
                              <div className="svd-notif-item-title">
                                <span>{item.title}</span>
                                {!item.read && <span className="unread-dot" />}
                              </div>
                              <div className="svd-notif-item-msg">{item.message}</div>
                              <div className="svd-notif-item-time">{formatRelativeTime(item.timestamp)}</div>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>

                  <div className="svd-notif-footer">
                    <Link
                      to="/mahasiswa/applications"
                      onClick={() => setNotifOpen(false)}
                    >
                      Semua Permohonan
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="9 18 15 12 9 6"/>
                      </svg>
                    </Link>
                    {notifications.length > 0 && (
                      <button
                        type="button"
                        className="svd-notif-clear"
                        onClick={() => clearNotifications && clearNotifications()}
                      >
                        Bersihkan
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User Profile Menu */}
            <div style={{ position: 'relative' }} ref={menuRef}>
              <div
                className="svd-avatar"
                role="button"
                tabIndex={0}
                onClick={() => {
                  setMenuOpen((prev) => !prev);
                  setNotifOpen(false);
                }}
                aria-label="Menu akun"
                title="Menu akun"
              >
                {initials}
              </div>

              {/* User Dropdown */}
              {menuOpen && (
                <div className="svd-menu-dropdown">
                  <div className="svd-menu-userinfo">
                    <div className="svd-menu-name">{user?.name}</div>
                    <div className="svd-menu-role">{user?.email || 'Mahasiswa'}</div>
                  </div>
                  <button
                    className="svd-menu-item"
                    onClick={() => {
                      setMenuOpen(false);
                      navigate('/mahasiswa/dashboard');
                    }}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/>
                    </svg>
                    Dashboard
                  </button>
                  <button
                    className="svd-menu-item"
                    onClick={() => {
                      setMenuOpen(false);
                      navigate('/mahasiswa/applications');
                    }}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>
                    </svg>
                    Permohonan Saya
                  </button>
                  <button
                    className="svd-menu-item"
                    onClick={() => {
                      setMenuOpen(false);
                      navigate('/mahasiswa/applications/new');
                    }}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 5v14M5 12h14"/>
                    </svg>
                    Ajukan Surat Baru
                  </button>
                  <div style={{ height: '1px', background: 'var(--line)', margin: '6px 0' }}></div>
                  <button className="svd-menu-item danger" onClick={handleLogout}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5M21 12H9"/>
                    </svg>
                    Keluar
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* ══ Main Page Content ══ */}
      {children}

      {/* ══ Mobile Bottom Navigation ══ */}
      <nav className="svd-mobilenav" aria-label="Navigasi mobile">
        <Link to="/mahasiswa/dashboard" className={`svd-mn ${isDashboard ? 'active' : ''}`}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/>
          </svg>
          Beranda
        </Link>
        <Link to="/mahasiswa/applications" className={`svd-mn ${isPermohonan ? 'active' : ''}`}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>
          </svg>
          Riwayat
        </Link>
        <Link to="/mahasiswa/applications/new" className={`svd-mn-fab ${isAjukan ? 'active' : ''}`} aria-label="Ajukan surat baru">
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
            <path d="M12 5v14M5 12h14"/>
          </svg>
        </Link>
        <button
          className="svd-mn"
          style={{ background: 'none', border: 'none', cursor: 'pointer' }}
          onClick={() => {
            setCmdkOpen(true);
            setCmdkQuery('');
            setCmdkSelected(0);
          }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <circle cx="11" cy="11" r="7"/><path d="M20 20l-3.2-3.2"/>
          </svg>
          Cari
        </button>
        <button
          className="svd-mn"
          style={{ background: 'none', border: 'none', cursor: 'pointer' }}
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="8" r="3.5"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>
          </svg>
          Profil
        </button>
      </nav>

      {/* ══ Command Palette Modal (⌘K) ══ */}
      {cmdkOpen && (
        <div
          className="svd-cmdk open"
          role="dialog"
          aria-modal="true"
          aria-label="Pencarian cepat"
          onClick={(e) => {
            if (e.target.classList.contains('svd-cmdk')) setCmdkOpen(false);
          }}
        >
          <div className="svd-cmdk-box">
            <div className="svd-cmdk-input">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <circle cx="11" cy="11" r="7"/><path d="M20 20l-3.2-3.2"/>
              </svg>
              <input
                ref={cmdkInputRef}
                type="text"
                placeholder="Cari aksi, halaman, atau permohonan…"
                value={cmdkQuery}
                onChange={(e) => {
                  setCmdkQuery(e.target.value);
                  setCmdkSelected(0);
                }}
                autoComplete="off"
                spellCheck="false"
              />
              <span className="svd-kbd" onClick={() => setCmdkOpen(false)} style={{ cursor: 'pointer' }}>
                ESC
              </span>
            </div>

            <div className="svd-cmdk-list" role="listbox">
              {filteredCommands.length === 0 ? (
                <div className="svd-cmdk-empty">Tidak ada hasil untuk pencarianmu</div>
              ) : (
                filteredCommands.map((cmd, idx) => (
                  <div
                    key={cmd.id}
                    className={`svd-cmdk-item ${idx === cmdkSelected ? 'selected' : ''}`}
                    aria-selected={idx === cmdkSelected}
                    onClick={() => {
                      setCmdkOpen(false);
                      cmd.run();
                    }}
                    onMouseEnter={() => setCmdkSelected(idx)}
                  >
                    <span className="ico">
                      {cmd.icon === 'plus' && (
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                          <path d="M12 5v14M5 12h14"/>
                        </svg>
                      )}
                      {cmd.icon === 'cap' && (
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M22 10L12 5 2 10l10 5 10-5z"/><path d="M6 12v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5"/>
                        </svg>
                      )}
                      {cmd.icon === 'list' && (
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>
                        </svg>
                      )}
                      {cmd.icon === 'home' && (
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/>
                        </svg>
                      )}
                      {cmd.icon === 'theme' && (
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
                        </svg>
                      )}
                      {cmd.icon === 'out' && (
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5M21 12H9"/>
                        </svg>
                      )}
                    </span>
                    <span>{cmd.label}</span>
                    <span className="hint">{cmd.hint}</span>
                  </div>
                ))
              )}
            </div>

            <div className="svd-cmdk-foot">
              <span><kbd>↑</kbd> <kbd>↓</kbd> navigasi</span>
              <span><kbd>↵</kbd> pilih</span>
              <span><kbd>esc</kbd> tutup</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
