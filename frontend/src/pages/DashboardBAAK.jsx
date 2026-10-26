import { useEffect, useState, useMemo, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { useNotifications } from '../context/NotificationContext';
import '../veridoc-baak.css';

const AV_COLORS = ['#1A56DB', '#0E7490', '#2E7D4F', '#B77E1A', '#7C3AED', '#BE185D', '#0F766E', '#B45309'];
function avatarColor(name = '') {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return AV_COLORS[h % AV_COLORS.length];
}

function initials(name = '') {
  return name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || 'U';
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
function fmtDate(iso) {
  if (!iso) return '-';
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getDate())} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${pad(d.getHours())}.${pad(d.getMinutes())}`;
}

function relTime(iso) {
  if (!iso) return '';
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return 'Baru saja';
  if (diff < 3600) return `${Math.max(1, Math.round(diff / 60))} menit lalu`;
  if (diff < 86400) return `${Math.round(diff / 3600)} jam lalu`;
  return `${Math.round(diff / 86400)} hari lalu`;
}

function formatJenisSurat(type = '') {
  if (type === 'surat_aktif_kuliah') return 'Surat Aktif Kuliah';
  if (type === 'skl') return 'Surat Keterangan Lulus';
  return type.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function mapStatus(status) {
  if (status === 'PENDING_VERIFIKASI') return 'pending';
  if (status === 'PENDING_TTD') return 'forwarded';
  if (status === 'SELESAI') return 'completed';
  if (status === 'DITOLAK') return 'rejected';
  return 'pending';
}

export default function DashboardBAAK() {
  const { user, logout } = useAuth();
  const { lastUpdate } = useNotifications();

  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // UI state
  const [filter, setFilter] = useState('all'); // all, pending, approved, rejected
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('newest'); // newest, oldest, name, status
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem('veridoc-theme') || 'light');

  // Modal Detail & Review
  const [selectedApp, setSelectedApp] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  // Toasts
  const [toasts, setToasts] = useState([]);
  const searchInputRef = useRef(null);

  // Initialize theme
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('veridoc-theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    addToast(`Mode ${next === 'dark' ? 'gelap' : 'terang'} diaktifkan.`, 'info');
  };

  const addToast = (message, type = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  };

  // Keyboard shortcut '/' to search
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (isModalOpen) closeModal();
        if (sidebarOpen) setSidebarOpen(false);
      }
      const tag = document.activeElement?.tagName;
      if (e.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isModalOpen, sidebarOpen]);

  // Fetch applications
  useEffect(() => {
    fetchApplications();
  }, [lastUpdate]);

  const fetchApplications = async (showToast = false) => {
    try {
      setLoading(true);
      setError('');
      // Query with status=all so BAAK can see pending, forwarded, finished, and rejected
      const res = await api.get('/baak/applications?status=all');
      const docs = res.data?.data?.documents || [];
      setApplications(docs);
      if (showToast) {
        addToast('Antrean berhasil dimuat ulang.', 'success');
      }
    } catch (err) {
      setError('Gagal memuat antrean permohonan.');
      addToast('Gagal memuat antrean permohonan.', 'danger');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {}
    logout();
  };

  const openDetail = async (id) => {
    try {
      const res = await api.get(`/baak/applications/${id}`);
      setSelectedApp(res.data?.data?.document || null);
      setRejectReason('');
      setIsModalOpen(true);
    } catch (err) {
      addToast('Gagal memuat detail permohonan', 'danger');
    }
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setSelectedApp(null);
    setRejectReason('');
  };

  const handleVerify = async (action) => {
    if (action === 'reject' && !rejectReason.trim()) {
      addToast('Alasan penolakan wajib diisi!', 'danger');
      return;
    }

    try {
      setActionLoading(true);
      await api.post(`/baak/applications/${selectedApp.id}/verify`, {
        action,
        reason: action === 'reject' ? rejectReason.trim() : undefined,
      });

      addToast(
        `Permohonan ${action === 'forward' ? 'berhasil diteruskan ke Kaprodi' : 'berhasil ditolak'}.`,
        action === 'forward' ? 'success' : 'danger'
      );
      closeModal();
      fetchApplications();
    } catch (err) {
      addToast(err.response?.data?.message || 'Terjadi kesalahan saat memproses permohonan.', 'danger');
    } finally {
      setActionLoading(false);
    }
  };

  const handleBulkAction = async (action) => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;

    let reason = '';
    if (action === 'reject') {
      const inputReason = window.prompt(`Masukkan alasan penolakan untuk ${ids.length} dokumen:`);
      if (!inputReason || !inputReason.trim()) {
        addToast('Alasan penolakan wajib diisi untuk menolak!', 'danger');
        return;
      }
      reason = inputReason.trim();
    }

    try {
      setActionLoading(true);
      let successCount = 0;
      for (const id of ids) {
        try {
          await api.post(`/baak/applications/${id}/verify`, {
            action,
            reason: action === 'reject' ? reason : undefined,
          });
          successCount++;
        } catch (e) {
          // ignore individual failure or log
        }
      }
      addToast(
        `${successCount} dokumen berhasil ${action === 'forward' ? 'diteruskan' : 'ditolak'}.`,
        action === 'forward' ? 'success' : 'danger'
      );
      setSelectedIds(new Set());
      fetchApplications();
    } catch (err) {
      addToast('Gagal memproses aksi massal.', 'danger');
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenFile = async (appId, file) => {
    try {
      const filename = file.path.replace('uploads/', '').replace('uploads\\\\', '');
      const res = await api.get(`/applications/${appId}/files/${filename}`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: res.headers['content-type'] || 'application/pdf' }));
      window.open(url, '_blank');
    } catch (e) {
      addToast('Gagal memuat file lampiran', 'danger');
    }
  };

  const handleExportReport = () => {
    if (filteredList.length === 0) {
      addToast('Tidak ada data untuk diekspor.', 'info');
      return;
    }

    const headers = ['ID', 'Nama Mahasiswa', 'Email', 'NIM', 'Jenis Surat', 'Status', 'Tanggal Pengajuan'];
    const rows = filteredList.map((app) => [
      app.id,
      `"${app.user?.name || '-'}"`,
      `"${app.user?.email || '-'}"`,
      `"${app.data_fields?.nim || '-'}"`,
      `"${formatJenisSurat(app.jenis_surat)}"`,
      `"${app.status}"`,
      `"${new Date(app.created_at).toLocaleString('id-ID')}"`,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `laporan-verifikasi-baak-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    addToast('Laporan berhasil diekspor ke CSV.', 'success');
  };

  // Counts calculation
  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;

    applications.forEach((app) => {
      if (app.status === 'PENDING_VERIFIKASI') pending++;
      else if (app.status === 'PENDING_TTD' || app.status === 'SELESAI') approved++;
      else if (app.status === 'DITOLAK') rejected++;
    });

    return {
      all: applications.length,
      pending,
      approved,
      rejected,
    };
  }, [applications]);

  // Filtered & sorted applications
  const filteredList = useMemo(() => {
    let list = applications.slice();

    // Filter by tab
    if (filter === 'pending') {
      list = list.filter((a) => a.status === 'PENDING_VERIFIKASI');
    } else if (filter === 'approved') {
      list = list.filter((a) => a.status === 'PENDING_TTD' || a.status === 'SELESAI');
    } else if (filter === 'rejected') {
      list = list.filter((a) => a.status === 'DITOLAK');
    }

    // Filter by search query
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter((a) => {
        const name = (a.user?.name || '').toLowerCase();
        const email = (a.user?.email || '').toLowerCase();
        const nim = String(a.data_fields?.nim || '').toLowerCase();
        const type = formatJenisSurat(a.jenis_surat).toLowerCase();
        const id = (a.id || '').toLowerCase();
        return name.includes(q) || email.includes(q) || nim.includes(q) || type.includes(q) || id.includes(q);
      });
    }

    // Sort
    const statusOrder = { PENDING_VERIFIKASI: 0, PENDING_TTD: 1, SELESAI: 2, DITOLAK: 3 };
    switch (sortBy) {
      case 'oldest':
        list.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
        break;
      case 'name':
        list.sort((a, b) => (a.user?.name || '').localeCompare(b.user?.name || ''));
        break;
      case 'status':
        list.sort(
          (a, b) =>
            (statusOrder[a.status] ?? 99) - (statusOrder[b.status] ?? 99) ||
            new Date(b.created_at) - new Date(a.created_at)
        );
        break;
      default:
        // newest
        list.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    }

    return list;
  }, [applications, filter, searchQuery, sortBy]);

  // Select all logic
  const visibleIds = filteredList.map((i) => i.id);
  const allChecked = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.has(id));
  const isIndeterminate = !allChecked && visibleIds.some((id) => selectedIds.has(id));

  const toggleSelectAll = (e) => {
    if (e.target.checked) {
      const next = new Set(selectedIds);
      visibleIds.forEach((id) => next.add(id));
      setSelectedIds(next);
    } else {
      const next = new Set(selectedIds);
      visibleIds.forEach((id) => next.delete(id));
      setSelectedIds(next);
    }
  };

  const toggleSelectRow = (id) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  return (
    <div className="baak-app">
      {/* ============ SIDEBAR ============ */}
      <aside className={`baak-sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="brand">
          <div className="brand-mark">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              <path d="m9 12 2 2 4-4" />
            </svg>
          </div>
          <div>
            <div className="brand-name">VeriDoc</div>
            <div className="brand-sub">Panel BAAK</div>
          </div>
        </div>

        <nav className="nav">
          <div className="nav-section">
            <div className="nav-title">Utama</div>
            <button
              className={`nav-item ${filter === 'all' ? 'active' : ''}`}
              onClick={() => {
                setFilter('all');
                setSidebarOpen(false);
              }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="7" height="9" rx="1.5" />
                <rect x="14" y="3" width="7" height="5" rx="1.5" />
                <rect x="14" y="12" width="7" height="9" rx="1.5" />
                <rect x="3" y="16" width="7" height="5" rx="1.5" />
              </svg>
              Dashboard
            </button>
            <button
              className={`nav-item ${filter === 'pending' ? 'active' : ''}`}
              onClick={() => {
                setFilter('pending');
                setSidebarOpen(false);
              }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <path d="M14 2v6h6" />
                <path d="m9 15 2 2 4-4" />
              </svg>
              Antrean Verifikasi
              {counts.pending > 0 && <span className="nav-badge">{counts.pending}</span>}
            </button>
            <button
              className={`nav-item ${filter === 'approved' ? 'active' : ''}`}
              onClick={() => {
                setFilter('approved');
                setSidebarOpen(false);
              }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 3v5h5" />
                <path d="M3.05 13A9 9 0 1 0 6 5.3L3 8" />
                <path d="M12 7v5l4 2" />
              </svg>
              Riwayat Disetujui
            </button>
          </div>

          <div className="nav-section">
            <div className="nav-title">Kelola</div>
            <button
              className="nav-item"
              onClick={() => addToast('Menu Mahasiswa akan segera hadir di pembaruan berikutnya.', 'info')}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
              Mahasiswa
            </button>
            <button
              className="nav-item"
              onClick={() => addToast('Daftar jenis surat: Surat Aktif Kuliah, Surat Keterangan Lulus (SKL).', 'info')}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 4h16v16H4z" />
                <path d="M4 9h16" />
                <path d="M9 20V9" />
              </svg>
              Jenis Surat
            </button>
          </div>

          <div className="nav-section">
            <div className="nav-title">Sistem</div>
            <button
              className="nav-item"
              onClick={() => addToast('Sistem VeriDoc BAAK v2.0 - Siap operasional.', 'info')}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
                <line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
              Bantuan
            </button>
          </div>
        </nav>

        <div className="sidebar-foot">
          <button className="user-chip" onClick={handleLogout} title="Klik untuk Logout">
            <div className="avatar" style={{ background: avatarColor(user?.name || 'BAAK') }}>
              {initials(user?.name || 'BAAK')}
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="user-chip-name">{user?.name || 'BAAK Test'}</div>
              <div className="user-chip-role">Verifikator · Logout</div>
            </div>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--text-muted)' }}>
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
          </button>
        </div>
      </aside>

      {/* Scrim for mobile sidebar */}
      <div className={`scrim ${sidebarOpen ? 'show' : ''}`} onClick={() => setSidebarOpen(false)} />

      {/* ============ MAIN ============ */}
      <div className="baak-main">
        <header className="baak-topbar">
          <button className="icon-btn hamburger" onClick={() => setSidebarOpen(true)} aria-label="Buka menu">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          </button>

          <div className="search-wrap">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <circle cx="11" cy="11" r="7" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              ref={searchInputRef}
              type="text"
              className="search-input"
              placeholder="Cari nama mahasiswa, NIM, atau jenis surat…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Cari dokumen"
            />
            <span className="kbd">/</span>
          </div>

          <div className="topbar-spacer" />

          <button className="icon-btn" onClick={toggleTheme} aria-label="Ganti tema" title={`Ganti ke mode ${theme === 'dark' ? 'terang' : 'gelap'}`}>
            {theme === 'dark' ? (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="4.5" />
                <line x1="12" y1="1.5" x2="12" y2="4" />
                <line x1="12" y1="20" x2="12" y2="22.5" />
                <line x1="4.2" y1="4.2" x2="6" y2="6" />
                <line x1="18" y1="18" x2="19.8" y2="19.8" />
                <line x1="1.5" y1="12" x2="4" y2="12" />
                <line x1="20" y1="12" x2="22.5" y2="12" />
                <line x1="4.2" y1="19.8" x2="6" y2="18" />
                <line x1="18" y1="6" x2="19.8" y2="4.2" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
              </svg>
            )}
          </button>

          <button
            className="icon-btn"
            aria-label="Notifikasi"
            onClick={() => addToast(`${counts.pending} pengajuan baru menunggu tindakan verifikasi.`, 'info')}
            title="Notifikasi"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
              <path d="M13.73 21a2 2 0 0 1-3.46 0" />
            </svg>
            {counts.pending > 0 && <span className="dot" />}
          </button>

          <div
            className="avatar"
            style={{
              background: avatarColor(user?.name || 'BAAK'),
              width: 36,
              height: 36,
              borderRadius: 10,
              fontSize: '.75rem',
            }}
            title={user?.name}
          >
            {initials(user?.name || 'BAAK')}
          </div>
        </header>

        <main className="baak-content">
          {/* Page Head */}
          <div className="page-head animate">
            <div>
              <h1 className="page-title">Antrean Verifikasi Dokumen</h1>
              <p className="page-sub">
                Halo, <strong>{user?.name || 'BAAK Test'}</strong> — ada{' '}
                <strong>{counts.pending}</strong> pengajuan menunggu tindakan Anda hari ini.
              </p>
            </div>
            <div className="head-actions">
              <button className="btn btn-secondary" onClick={() => fetchApplications(true)} disabled={loading}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 3v5h5" />
                  <path d="M3.05 13A9 9 0 1 0 6 5.3L3 8" />
                </svg>
                {loading ? 'Memuat...' : 'Muat Ulang'}
              </button>
              <button className="btn btn-primary" onClick={handleExportReport}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="7 10 12 15 17 10" />
                  <line x1="12" y1="15" x2="12" y2="3" />
                </svg>
                Ekspor Laporan
              </button>
            </div>
          </div>

          {/* Stat Cards */}
          <div className="stat-grid animate" style={{ animationDelay: '.05s' }}>
            <div className="stat-card" style={{ '--glow': 'rgba(183,126,26,.14)' }}>
              <div className="stat-top">
                <span className="stat-label">Menunggu Verifikasi</span>
                <span className="stat-icon" style={{ '--tint': 'var(--warning-soft)', '--tonal': 'var(--warning-color)' }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="9" />
                    <polyline points="12 7 12 12 15 14" />
                  </svg>
                </span>
              </div>
              <div className="stat-value">{counts.pending}</div>
              <div className="stat-foot">
                <span className="trend up">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="18 15 12 9 6 15" />
                  </svg>
                  Perlu Tinjauan
                </span>
              </div>
            </div>

            <div className="stat-card" style={{ '--glow': 'rgba(46,125,79,.14)' }}>
              <div className="stat-top">
                <span className="stat-label">Disetujui / Selesai</span>
                <span className="stat-icon" style={{ '--tint': 'var(--success-soft)', '--tonal': 'var(--success-color)' }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                    <polyline points="22 4 12 14.01 9 11.01" />
                  </svg>
                </span>
              </div>
              <div className="stat-value">{counts.approved}</div>
              <div className="stat-foot">
                <span className="trend up">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="18 15 12 9 6 15" />
                  </svg>
                  Diteruskan
                </span>
              </div>
            </div>

            <div className="stat-card" style={{ '--glow': 'rgba(179,38,30,.13)' }}>
              <div className="stat-top">
                <span className="stat-label">Ditolak</span>
                <span className="stat-icon" style={{ '--tint': 'var(--danger-soft)', '--tonal': 'var(--danger-color)' }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="9" />
                    <line x1="15" y1="9" x2="9" y2="15" />
                    <line x1="9" y1="9" x2="15" y2="15" />
                  </svg>
                </span>
              </div>
              <div className="stat-value">{counts.rejected}</div>
              <div className="stat-foot">
                <span className="trend flat">—</span> dokumen ditolak
              </div>
            </div>

            <div className="stat-card" style={{ '--glow': 'rgba(26,86,219,.15)' }}>
              <div className="stat-top">
                <span className="stat-label">Total Pengajuan</span>
                <span className="stat-icon" style={{ '--tint': 'var(--primary-soft)', '--tonal': 'var(--primary-color)' }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" />
                  </svg>
                </span>
              </div>
              <div className="stat-value">{counts.all}</div>
              <div className="stat-foot">
                <span className="trend up">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="18 15 12 9 6 15" />
                  </svg>
                  Aktif
                </span>
              </div>
            </div>
          </div>

          {/* Main Panel */}
          <section className="panel animate" style={{ animationDelay: '.1s' }}>
            <div className="panel-head">
              <div className="panel-title">
                Daftar Pengajuan
                <span className="count-pill">{filteredList.length}</span>
              </div>
              <div className="toolbar">
                <div className="segmented">
                  <button
                    className={`seg-btn ${filter === 'all' ? 'active' : ''}`}
                    onClick={() => setFilter('all')}
                  >
                    Semua <span className="n">{counts.all}</span>
                  </button>
                  <button
                    className={`seg-btn ${filter === 'pending' ? 'active' : ''}`}
                    onClick={() => setFilter('pending')}
                  >
                    Menunggu <span className="n">{counts.pending}</span>
                  </button>
                  <button
                    className={`seg-btn ${filter === 'approved' ? 'active' : ''}`}
                    onClick={() => setFilter('approved')}
                  >
                    Disetujui <span className="n">{counts.approved}</span>
                  </button>
                  <button
                    className={`seg-btn ${filter === 'rejected' ? 'active' : ''}`}
                    onClick={() => setFilter('rejected')}
                  >
                    Ditolak <span className="n">{counts.rejected}</span>
                  </button>
                </div>
                <select
                  className="select"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  aria-label="Urutkan"
                >
                  <option value="newest">Terbaru</option>
                  <option value="oldest">Terlama</option>
                  <option value="name">Nama A–Z</option>
                  <option value="status">Status</option>
                </select>
              </div>
            </div>

            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th className="col-check">
                      <input
                        type="checkbox"
                        checked={allChecked}
                        ref={(el) => {
                          if (el) el.indeterminate = isIndeterminate;
                        }}
                        onChange={toggleSelectAll}
                        aria-label="Pilih semua"
                      />
                    </th>
                    <th>Mahasiswa</th>
                    <th>Jenis Surat</th>
                    <th>Waktu Pengajuan</th>
                    <th>Status</th>
                    <th className="col-action">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredList.map((app) => {
                    const isSelected = selectedIds.has(app.id);
                    const fileCount = Array.isArray(app.data_fields?.uploaded_files)
                      ? app.data_fields.uploaded_files.length
                      : 0;
                    const nim = app.data_fields?.nim || 'NIM tidak tersedia';
                    const prodi = app.data_fields?.prodi || 'Program Studi';

                    let badgeCls = 'badge-warning';
                    let badgeLabel = 'Menunggu';
                    if (app.status === 'PENDING_TTD') {
                      badgeCls = 'badge-info';
                      badgeLabel = 'Menunggu TTD';
                    } else if (app.status === 'SELESAI') {
                      badgeCls = 'badge-success';
                      badgeLabel = 'Selesai';
                    } else if (app.status === 'DITOLAK') {
                      badgeCls = 'badge-danger';
                      badgeLabel = 'Ditolak';
                    }

                    return (
                      <tr key={app.id} className={isSelected ? 'selected' : ''}>
                        <td className="col-check">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelectRow(app.id)}
                            aria-label={`Pilih ${app.user?.name}`}
                          />
                        </td>
                        <td>
                          <div className="student">
                            <div className="avatar" style={{ background: avatarColor(app.user?.name || '') }}>
                              {initials(app.user?.name || '')}
                            </div>
                            <div style={{ minWidth: 0 }}>
                              <div className="student-name">{app.user?.name || 'Mahasiswa'}</div>
                              <div className="student-meta">{app.user?.email}</div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className="type-tag">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                              <path d="M14 2v6h6" />
                            </svg>
                            {formatJenisSurat(app.jenis_surat)}
                          </span>
                          <div className="cell-sub" style={{ marginTop: '.3rem' }}>
                            {nim} · {prodi}
                          </div>
                        </td>
                        <td>
                          <div className="cell-strong">{fmtDate(app.created_at)}</div>
                          <div className="cell-sub">
                            {relTime(app.created_at)} · {fileCount} berkas
                          </div>
                        </td>
                        <td>
                          <span className={`badge ${badgeCls}`}>
                            <span className="pip" />
                            {badgeLabel}
                          </span>
                        </td>
                        <td className="col-action">
                          <button
                            className="btn btn-primary btn-sm"
                            onClick={() => openDetail(app.id)}
                          >
                            {app.status === 'PENDING_VERIFIKASI' ? 'Tinjau' : 'Lihat'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {filteredList.length === 0 && !loading && (
              <div className="empty">
                <div className="empty-icon">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="11" cy="11" r="7" />
                    <line x1="21" y1="21" x2="16.65" y2="16.65" />
                  </svg>
                </div>
                <h4>Tidak ada dokumen ditemukan</h4>
                <p>Coba ubah kata kunci pencarian atau pilih filter status yang berbeda.</p>
              </div>
            )}
          </section>
        </main>
      </div>

      {/* ============ BULK BAR ============ */}
      <div className={`bulk-bar ${selectedIds.size > 0 ? 'show' : ''}`}>
        <span className="bulk-count">
          <strong>{selectedIds.size}</strong> dokumen dipilih
        </span>
        <span className="divider" />
        <div className="bulk-actions">
          <button
            className="btn btn-sm btn-approve"
            onClick={() => handleBulkAction('forward')}
            disabled={actionLoading}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
            Setujui
          </button>
          <button
            className="btn btn-sm btn-reject"
            onClick={() => handleBulkAction('reject')}
            disabled={actionLoading}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
            Tolak
          </button>
          <button className="btn btn-sm" onClick={() => setSelectedIds(new Set())}>
            Batal
          </button>
        </div>
      </div>

      {/* ============ MODAL REVIEW / DETAIL ============ */}
      {isModalOpen && selectedApp && (
        <div className="modal-overlay show" onClick={(e) => e.target.classList.contains('modal-overlay') && closeModal()}>
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="modalTitle">
            <div className="modal-head">
              <div className="avatar" style={{ background: avatarColor(selectedApp.user?.name || '') }}>
                {initials(selectedApp.user?.name || '')}
              </div>
              <div style={{ minWidth: 0 }}>
                <h3 id="modalTitle">{selectedApp.user?.name || 'Mahasiswa'}</h3>
                <p id="modalSub">
                  {selectedApp.user?.email} · {selectedApp.data_fields?.nim || selectedApp.id.slice(0, 8)}
                </p>
              </div>
              <button className="icon-btn" onClick={closeModal} aria-label="Tutup">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            <div className="modal-body">
              <div>
                <div className="section-label">Pratinjau Berkas & Lampiran</div>
                <div className="doc-preview">
                  <div className="doc-paper">
                    <div className="ph">
                      <div className="ph-mark" />
                      <div style={{ flex: 1 }}>
                        <div className="bar dark w70" />
                        <div className="bar w45" />
                      </div>
                    </div>
                    <div className="bar dark w60" style={{ margin: '0 auto 1rem' }} />
                    <div className="rule" />
                    <div className="lines">
                      <div className="bar w90" />
                      <div className="bar w90" />
                      <div className="bar w60" />
                      <div className="bar w90" />
                      <div className="bar w45" />
                    </div>
                    <div className="stamp">
                      SAH<br />BAAK
                    </div>
                  </div>
                </div>

                {/* Real Attachment list */}
                {selectedApp.data_fields?.uploaded_files && Array.isArray(selectedApp.data_fields.uploaded_files) && selectedApp.data_fields.uploaded_files.length > 0 ? (
                  <div style={{ marginTop: '1rem' }}>
                    <div style={{ fontSize: '.75rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '.35rem' }}>
                      Berkas Lampiran Syarat ({selectedApp.data_fields.uploaded_files.length})
                    </div>
                    <div className="file-chips">
                      {selectedApp.data_fields.uploaded_files.map((file, idx) => (
                        <button
                          key={idx}
                          type="button"
                          className="file-chip-btn"
                          onClick={() => handleOpenFile(selectedApp.id, file)}
                          title="Klik untuk membuka lampiran di tab baru"
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                            <polyline points="14 2 14 8 20 8" />
                            <line x1="16" y1="13" x2="8" y2="13" />
                            <line x1="16" y1="17" x2="8" y2="17" />
                            <polyline points="10 9 9 9 8 9" />
                          </svg>
                          <span style={{ flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {file.originalName || `Lampiran ${idx + 1}`}
                          </span>
                          <span style={{ fontSize: '.7rem', color: 'var(--text-muted)' }}>Buka ↗</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p style={{ fontSize: '.75rem', color: 'var(--text-muted)', marginTop: '.6rem', textAlign: 'center' }}>
                    Tidak ada berkas lampiran tambahan.
                  </p>
                )}
              </div>

              <div>
                <div className="section-label">Detail Pengajuan</div>
                <div className="info-list">
                  <div className="info-row">
                    <span className="k">ID Pengajuan</span>
                    <span className="v">{selectedApp.id}</span>
                  </div>
                  <div className="info-row">
                    <span className="k">Jenis Surat</span>
                    <span className="v">{formatJenisSurat(selectedApp.jenis_surat)}</span>
                  </div>
                  <div className="info-row">
                    <span className="k">Waktu Pengajuan</span>
                    <span className="v">{fmtDate(selectedApp.created_at)}</span>
                  </div>

                  {/* Dynamic Fields */}
                  {selectedApp.data_fields &&
                    Object.entries(selectedApp.data_fields).map(([key, value]) => {
                      if (key === 'uploaded_files') return null;
                      const label = key
                        .split('_')
                        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
                        .join(' ');
                      return (
                        <div key={key} className="info-row">
                          <span className="k">{label}</span>
                          <span className="v">
                            {typeof value === 'object' ? JSON.stringify(value) : String(value)}
                          </span>
                        </div>
                      );
                    })}

                  {selectedApp.rejection_reason && (
                    <div className="info-row" style={{ color: 'var(--danger-color)' }}>
                      <span className="k">Alasan Penolakan</span>
                      <span className="v">{selectedApp.rejection_reason}</span>
                    </div>
                  )}
                </div>

                {selectedApp.status === 'PENDING_VERIFIKASI' && (
                  <div style={{ marginTop: '1.25rem' }}>
                    <label className="field-label" htmlFor="noteField">
                      Alasan Penolakan / Catatan Verifikator{' '}
                      <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>
                        (Wajib diisi jika menolak)
                      </span>
                    </label>
                    <textarea
                      id="noteField"
                      className="form-control"
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder="Contoh: Lampiran berkas buram atau data semester belum sesuai, mohon perbaiki."
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="modal-foot">
              <span
                className={`badge ${
                  selectedApp.status === 'PENDING_VERIFIKASI'
                    ? 'badge-warning'
                    : selectedApp.status === 'DITOLAK'
                    ? 'badge-danger'
                    : 'badge-success'
                }`}
              >
                <span className="pip" />
                {selectedApp.status === 'PENDING_VERIFIKASI'
                  ? 'Menunggu Tindakan'
                  : selectedApp.status === 'DITOLAK'
                  ? 'Ditolak'
                  : 'Valid / Disetujui'}
              </span>

              <span className="spacer" />

              <button className="btn btn-secondary" onClick={closeModal} disabled={actionLoading}>
                Tutup
              </button>

              {selectedApp.status === 'PENDING_VERIFIKASI' && (
                <>
                  <button
                    className="btn btn-danger"
                    onClick={() => handleVerify('reject')}
                    disabled={actionLoading}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                      <line x1="18" y1="6" x2="6" y2="18" />
                      <line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                    Tolak
                  </button>
                  <button
                    className="btn btn-success"
                    onClick={() => handleVerify('forward')}
                    disabled={actionLoading}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                    Teruskan (Valid)
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ============ TOASTS ============ */}
      <div className="baak-toast-stack">
        {toasts.map((t) => (
          <div key={t.id} className={`baak-toast ${t.type}`}>
            <span className="toast-ico">
              {t.type === 'success' ? (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              ) : t.type === 'danger' ? (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                  <circle cx="12" cy="12" r="9" />
                  <line x1="12" y1="11" x2="12" y2="16" />
                  <line x1="12" y1="8" x2="12.01" y2="8" />
                </svg>
              )}
            </span>
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
