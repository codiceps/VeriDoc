import { useEffect, useState, useMemo, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { useNotifications } from '../context/NotificationContext';
import '../veridoc-kaprodi.css';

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
  if (diff < 60) return 'baru saja';
  if (diff < 3600) return `${Math.max(1, Math.round(diff / 60))} menit lalu`;
  if (diff < 86400) return `${Math.round(diff / 3600)} jam lalu`;
  return `${Math.round(diff / 86400)} hari lalu`;
}

// Compute deadline from created_at (+3 days default)
function getDeadline(iso) {
  if (!iso) return new Date();
  const d = new Date(iso);
  d.setDate(d.getDate() + 3);
  return d;
}

function deadlineInfo(deadlineDate) {
  const now = new Date();
  const dl = new Date(deadlineDate);
  const diffH = (dl - now) / 3600000;
  if (diffH < 0) {
    const late = Math.abs(Math.round(diffH / 24));
    return { cls: 'late', text: late === 0 ? 'Terlambat' : `Terlambat ${late} hari` };
  }
  if (diffH < 24) {
    return { cls: 'soon', text: `Tersisa ${Math.max(1, Math.round(diffH))} jam` };
  }
  const days = Math.round(diffH / 24);
  return { cls: 'safe', text: `Tersisa ${days} hari` };
}

function formatJenisSurat(type = '') {
  if (type === 'surat_aktif_kuliah') return 'Surat Aktif Kuliah';
  if (type === 'skl') return 'Surat Keterangan Lulus';
  return type.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function DashboardKaprodi() {
  const { user, logout } = useAuth();
  const { lastUpdate } = useNotifications();

  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // UI state
  const [filter, setFilter] = useState('all'); // all, pending, signed, returned
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('newest'); // newest, oldest, deadline, name
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem('veridoc-theme') || 'light');

  // Modal Detail & Sign
  const [selectedApp, setSelectedApp] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isPadSigned, setIsPadSigned] = useState(false);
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
      // Query with status=all so Kaprodi can see pending, signed, and returned
      const res = await api.get('/kaprodi/applications?status=all');
      const docs = res.data?.data?.documents || [];
      setApplications(docs);
      if (showToast) {
        addToast('Antrean tanda tangan berhasil dimuat ulang.', 'success');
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

  const openDetail = (id) => {
    const app = applications.find((a) => a.id === id);
    if (!app) return;
    setSelectedApp(app);
    setIsPadSigned(app.status === 'SELESAI');
    setRejectReason(app.rejection_reason || '');
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setSelectedApp(null);
    setIsPadSigned(false);
    setRejectReason('');
  };

  const handleSign = async () => {
    if (!selectedApp) return;
    if (!isPadSigned) {
      addToast('Silakan klik area tanda tangan digital terlebih dahulu.', 'warning');
      return;
    }

    try {
      setActionLoading(true);
      await api.post(`/kaprodi/applications/${selectedApp.id}/approve`);
      addToast('Dokumen berhasil disetujui dan ditandatangani secara digital.', 'success');
      closeModal();
      fetchApplications();
    } catch (err) {
      addToast(err.response?.data?.message || 'Terjadi kesalahan saat memproses tanda tangan.', 'danger');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReturn = async () => {
    if (!selectedApp) return;
    if (!rejectReason.trim()) {
      addToast('Alasan pengembalian/penolakan wajib diisi!', 'danger');
      return;
    }

    try {
      setActionLoading(true);
      await api.post(`/kaprodi/applications/${selectedApp.id}/reject`, { reason: rejectReason.trim() });
      addToast('Dokumen berhasil dikembalikan untuk revisi.', 'warning');
      closeModal();
      fetchApplications();
    } catch (err) {
      addToast(err.response?.data?.message || 'Terjadi kesalahan saat memproses penolakan.', 'danger');
    } finally {
      setActionLoading(false);
    }
  };

  const handleBulkSign = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;

    try {
      setActionLoading(true);
      let successCount = 0;
      for (const id of ids) {
        try {
          await api.post(`/kaprodi/applications/${id}/approve`);
          successCount++;
        } catch (e) {
          // ignore individual error
        }
      }
      addToast(`${successCount} dokumen berhasil ditandatangani secara digital.`, 'success');
      setSelectedIds(new Set());
      fetchApplications();
    } catch (err) {
      addToast('Gagal memproses tanda tangan massal.', 'danger');
    } finally {
      setActionLoading(false);
    }
  };

  const handleBulkReturn = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;

    const inputReason = window.prompt(`Masukkan alasan pengembalian untuk ${ids.length} dokumen:`);
    if (!inputReason || !inputReason.trim()) {
      addToast('Alasan pengembalian wajib diisi!', 'danger');
      return;
    }

    try {
      setActionLoading(true);
      let successCount = 0;
      for (const id of ids) {
        try {
          await api.post(`/kaprodi/applications/${id}/reject`, { reason: inputReason.trim() });
          successCount++;
        } catch (e) {
          // ignore
        }
      }
      addToast(`${successCount} dokumen berhasil dikembalikan untuk revisi.`, 'warning');
      setSelectedIds(new Set());
      fetchApplications();
    } catch (err) {
      addToast('Gagal memproses pengembalian massal.', 'danger');
    } finally {
      setActionLoading(false);
    }
  };

  const handleSignAllPending = async () => {
    const pendingIds = applications.filter((a) => a.status === 'PENDING_TTD').map((a) => a.id);
    if (pendingIds.length === 0) {
      addToast('Tidak ada dokumen yang menunggu tanda tangan saat ini.', 'info');
      return;
    }

    if (!window.confirm(`Apakah Anda yakin ingin menandatangani semua ${pendingIds.length} dokumen yang menunggu?`)) {
      return;
    }

    try {
      setActionLoading(true);
      let successCount = 0;
      for (const id of pendingIds) {
        try {
          await api.post(`/kaprodi/applications/${id}/approve`);
          successCount++;
        } catch (e) {}
      }
      addToast(`${successCount} dokumen berhasil ditandatangani secara digital.`, 'success');
      fetchApplications();
    } catch (err) {
      addToast('Gagal memproses tanda tangan.', 'danger');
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

  // Counts
  const counts = useMemo(() => {
    let pending = 0;
    let signed = 0;
    let returned = 0;

    applications.forEach((app) => {
      if (app.status === 'PENDING_TTD') pending++;
      else if (app.status === 'SELESAI') signed++;
      else if (app.status === 'DITOLAK') returned++;
    });

    return {
      all: applications.length,
      pending,
      signed,
      returned,
    };
  }, [applications]);

  // Filter & sort
  const filteredList = useMemo(() => {
    let list = applications.slice();

    // Filter tab
    if (filter === 'pending') {
      list = list.filter((a) => a.status === 'PENDING_TTD');
    } else if (filter === 'signed') {
      list = list.filter((a) => a.status === 'SELESAI');
    } else if (filter === 'returned') {
      list = list.filter((a) => a.status === 'DITOLAK');
    }

    // Search query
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
    switch (sortBy) {
      case 'oldest':
        list.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
        break;
      case 'deadline':
        list.sort((a, b) => getDeadline(a.created_at) - getDeadline(b.created_at));
        break;
      case 'name':
        list.sort((a, b) => (a.user?.name || '').localeCompare(b.user?.name || ''));
        break;
      default:
        // newest
        list.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    }

    return list;
  }, [applications, filter, searchQuery, sortBy]);

  // Select all logic (for pending only)
  const pendingVisibleIds = filteredList.filter((i) => i.status === 'PENDING_TTD').map((i) => i.id);
  const allChecked = pendingVisibleIds.length > 0 && pendingVisibleIds.every((id) => selectedIds.has(id));
  const isIndeterminate = !allChecked && pendingVisibleIds.some((id) => selectedIds.has(id));

  const toggleSelectAll = (e) => {
    if (e.target.checked) {
      const next = new Set(selectedIds);
      pendingVisibleIds.forEach((id) => next.add(id));
      setSelectedIds(next);
    } else {
      const next = new Set(selectedIds);
      pendingVisibleIds.forEach((id) => next.delete(id));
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
    <div className="kaprodi-app">
      {/* ============ SIDEBAR ============ */}
      <aside className={`kaprodi-sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="brand">
          <div className="brand-mark">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              <path d="m9 12 2 2 4-4" />
            </svg>
          </div>
          <div>
            <div className="brand-name">VeriDoc</div>
            <div className="brand-sub">Panel Kaprodi</div>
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
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
              </svg>
              Tanda Tangan
              {counts.pending > 0 && <span className="nav-badge">{counts.pending}</span>}
            </button>
            <button
              className={`nav-item ${filter === 'signed' ? 'active' : ''}`}
              onClick={() => {
                setFilter('signed');
                setSidebarOpen(false);
              }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 3v5h5" />
                <path d="M3.05 13A9 9 0 1 0 6 5.3L3 8" />
                <path d="M12 7v5l4 2" />
              </svg>
              Riwayat Selesai
            </button>
          </div>

          <div className="nav-section">
            <div className="nav-title">Kelola</div>
            <button
              className="nav-item"
              onClick={() => addToast('Manajemen mahasiswa terhubung otomatis dari sistem akademik.', 'info')}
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
              onClick={() => addToast('Template surat aktif: Surat Aktif Kuliah & SKL berstandar digital.', 'info')}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <path d="M14 2v6h6" />
              </svg>
              Template Surat
            </button>
            <button
              className="nav-item"
              onClick={() => addToast('Sertifikat digital X.509 Kaprodi aktif dan valid.', 'info')}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.6 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6 1.65 1.65 0 0 0 10 3.09V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9v0a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </svg>
              Pengaturan
            </button>
          </div>

          <div className="nav-section">
            <div className="nav-title">Lainnya</div>
            <button
              className="nav-item"
              onClick={() => addToast('Bantuan penandatanganan: klik dokumen untuk melihat pratinjau dan tekan Tanda Tangani.', 'info')}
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
            <div className="avatar" style={{ background: 'linear-gradient(135deg,#7C3AED,#22D3EE)' }}>
              {initials(user?.name || 'Kaprodi')}
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="user-chip-name">{user?.name || 'Kaprodi Test'}</div>
              <div className="user-chip-role">Ketua Program Studi · Logout</div>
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
      <div className="kaprodi-main">
        <header className="kaprodi-topbar">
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
            onClick={() => addToast(`${counts.pending} dokumen menunggu tanda tangan Anda.`, 'info')}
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
              background: 'linear-gradient(135deg,#7C3AED,#22D3EE)',
              width: 36,
              height: 36,
              borderRadius: 10,
              fontSize: '.75rem',
            }}
            title={user?.name}
          >
            {initials(user?.name || 'Kaprodi')}
          </div>
        </header>

        <main className="kaprodi-content">
          {/* Page Head */}
          <div className="page-head animate">
            <div>
              <h1 className="page-title">Antrean Penandatanganan Dokumen</h1>
              <p className="page-sub">
                Selamat datang, <strong>{user?.name || 'Kaprodi Test'}</strong> —{' '}
                <strong>{counts.pending}</strong> dokumen menunggu tanda tangan Anda.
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
              <button className="btn btn-primary" onClick={handleSignAllPending} disabled={actionLoading || counts.pending === 0}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 20h9" />
                  <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                </svg>
                Tanda Tangan Massal ({counts.pending})
              </button>
            </div>
          </div>

          {/* Stats Cards */}
          <div className="stat-grid animate" style={{ animationDelay: '.05s' }}>
            <div className="stat-card" style={{ '--glow': 'rgba(183,126,26,.14)' }}>
              <div className="stat-top">
                <span className="stat-label">Menunggu Tanda Tangan</span>
                <span className="stat-icon" style={{ '--tint': 'var(--warning-soft)', '--tonal': 'var(--warning-color)' }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 20h9" />
                    <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                  </svg>
                </span>
              </div>
              <div className="stat-value">{counts.pending}</div>
              <div className="stat-foot">
                <span className="trend up">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="18 15 12 9 6 15" />
                  </svg>
                  Perlu Tindakan
                </span>
              </div>
            </div>

            <div className="stat-card" style={{ '--glow': 'rgba(46,125,79,.14)' }}>
              <div className="stat-top">
                <span className="stat-label">Ditandatangani (Selesai)</span>
                <span className="stat-icon" style={{ '--tint': 'var(--success-soft)', '--tonal': 'var(--success-color)' }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                    <polyline points="22 4 12 14.01 9 11.01" />
                  </svg>
                </span>
              </div>
              <div className="stat-value">{counts.signed}</div>
              <div className="stat-foot">
                <span className="trend up">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="18 15 12 9 6 15" />
                  </svg>
                  Tervalidasi Digital
                </span>
              </div>
            </div>

            <div className="stat-card" style={{ '--glow': 'rgba(183,126,26,.13)' }}>
              <div className="stat-top">
                <span className="stat-label">Dikembalikan / Ditolak</span>
                <span className="stat-icon" style={{ '--tint': 'var(--danger-soft)', '--tonal': 'var(--danger-color)' }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 3v5h5" />
                    <path d="M3.05 13A9 9 0 1 0 6 5.3L3 8" />
                  </svg>
                </span>
              </div>
              <div className="stat-value">{counts.returned}</div>
              <div className="stat-foot">
                <span className="trend flat">—</span> perlu revisi
              </div>
            </div>

            <div className="stat-card" style={{ '--glow': 'rgba(26,86,219,.15)' }}>
              <div className="stat-top">
                <span className="stat-label">Total Permohonan</span>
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
                  Proses BAAK & Kaprodi
                </span>
              </div>
            </div>
          </div>

          {/* Main Panel */}
          <section className="panel animate" style={{ animationDelay: '.1s' }}>
            <div className="panel-head">
              <div className="panel-title">
                Daftar Dokumen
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
                    className={`seg-btn ${filter === 'signed' ? 'active' : ''}`}
                    onClick={() => setFilter('signed')}
                  >
                    Ditandatangani <span className="n">{counts.signed}</span>
                  </button>
                  <button
                    className={`seg-btn ${filter === 'returned' ? 'active' : ''}`}
                    onClick={() => setFilter('returned')}
                  >
                    Dikembalikan <span className="n">{counts.returned}</span>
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
                  <option value="deadline">Tenggat Terdekat</option>
                  <option value="name">Nama A–Z</option>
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
                    <th>Diajukan</th>
                    <th>Tenggat</th>
                    <th>Status</th>
                    <th className="col-action">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredList.map((app) => {
                    const isPending = app.status === 'PENDING_TTD';
                    const isSelected = selectedIds.has(app.id);
                    const deadline = getDeadline(app.created_at);
                    const dl = deadlineInfo(deadline);
                    const isUrgent = isPending && (dl.cls === 'late' || dl.cls === 'soon');
                    const nim = app.data_fields?.nim || 'NIM -';
                    const prodi = app.data_fields?.prodi || 'Program Studi';

                    let badgeCls = 'badge-warning';
                    let badgeLabel = 'Menunggu TTD';
                    if (app.status === 'SELESAI') {
                      badgeCls = 'badge-success';
                      badgeLabel = 'Ditandatangani';
                    } else if (app.status === 'DITOLAK') {
                      badgeCls = 'badge-danger';
                      badgeLabel = 'Dikembalikan';
                    }

                    return (
                      <tr
                        key={app.id}
                        className={`${isSelected ? 'selected' : ''} ${isUrgent ? 'urgent' : ''}`}
                      >
                        <td className="col-check">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            disabled={!isPending}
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
                              <div className="student-meta">{nim} · {prodi}</div>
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
                            {app.id.slice(0, 8)}…
                          </div>
                        </td>
                        <td>
                          <div className="cell-strong">{fmtDate(app.created_at)}</div>
                          <div className="cell-sub">{relTime(app.created_at)}</div>
                        </td>
                        <td>
                          {isPending ? (
                            <span className={`deadline ${dl.cls}`}>
                              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                                <circle cx="12" cy="12" r="9" />
                                <polyline points="12 7 12 12 15 14" />
                              </svg>
                              {dl.text}
                            </span>
                          ) : (
                            <span className="cell-sub" style={{ marginTop: 0 }}>
                              {fmtDate(deadline).split(',')[0]}
                            </span>
                          )}
                        </td>
                        <td>
                          <span className={`badge ${badgeCls}`}>
                            <span className="pip" />
                            {badgeLabel}
                          </span>
                        </td>
                        <td className="col-action">
                          <button
                            className={`btn ${isPending ? 'btn-primary' : 'btn-secondary'} btn-sm`}
                            onClick={() => openDetail(app.id)}
                          >
                            {isPending ? 'Tinjau' : 'Lihat'}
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
                    <path d="M9 12l2 2 4-4" />
                    <path d="M21 12c0 4.97-4.03 9-9 9s-9-4.03-9-9 4.03-9 9-9c1.66 0 3.22.45 4.56 1.24" />
                  </svg>
                </div>
                <h4>Tidak ada dokumen ditemukan</h4>
                <p>Ubah kata kunci pencarian atau pilih filter status yang berbeda untuk melihat dokumen lainnya.</p>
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
            className="btn btn-sm btn-sign"
            onClick={handleBulkSign}
            disabled={actionLoading}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 20h9" />
              <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
            </svg>
            Tanda Tangani
          </button>
          <button
            className="btn btn-sm btn-return"
            onClick={handleBulkReturn}
            disabled={actionLoading}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 3v5h5" />
              <path d="M3.05 13A9 9 0 1 0 6 5.3L3 8" />
            </svg>
            Kembalikan
          </button>
          <button className="btn btn-sm" onClick={() => setSelectedIds(new Set())}>
            Batal
          </button>
        </div>
      </div>

      {/* ============ MODAL TINJAU / TTD ============ */}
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
              <button className="icon-btn" onClick={closeModal} aria-label="Tutup" disabled={actionLoading}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            <div className="modal-body">
              <div>
                <div className="section-label">Pratinjau Dokumen</div>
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
                    <div className="signature-line" />
                  </div>
                </div>

                {/* Real Attachments */}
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

                <div className="section-label" style={{ marginTop: '1.25rem' }}>Pemeriksaan Kelengkapan</div>
                <div className="check-list">
                  <div className="check-item ok">
                    <span className="cbox">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    </span>
                    <span>Telah diverifikasi sah oleh BAAK</span>
                  </div>
                  <div className="check-item ok">
                    <span className="cbox">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    </span>
                    <span>Format data sesuai standar program studi</span>
                  </div>
                  <div className="check-item ok">
                    <span className="cbox">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    </span>
                    <span>Sertifikat digital Kaprodi siap digunakan</span>
                  </div>
                </div>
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
                    <span className="k">Diajukan</span>
                    <span className="v">{fmtDate(selectedApp.created_at)}</span>
                  </div>
                  <div className="info-row">
                    <span className="k">Tenggat</span>
                    <span className="v">{fmtDate(getDeadline(selectedApp.created_at))}</span>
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
                      <span className="k">Alasan Pengembalian</span>
                      <span className="v">{selectedApp.rejection_reason}</span>
                    </div>
                  )}
                </div>

                {/* Digital Signature Pad */}
                <div style={{ marginTop: '1.25rem' }}>
                  <label className="field-label">Tanda Tangan Digital Kaprodi</label>
                  <div
                    className={`sig-pad ${isPadSigned ? 'signed' : ''}`}
                    onClick={() => {
                      if (selectedApp.status === 'PENDING_TTD') {
                        setIsPadSigned(!isPadSigned);
                        if (!isPadSigned) addToast('Tanda tangan digital siap diterapkan.', 'info');
                      }
                    }}
                    style={{
                      cursor: selectedApp.status === 'PENDING_TTD' ? 'pointer' : 'default',
                      opacity: selectedApp.status === 'PENDING_TTD' ? 1 : 0.8,
                    }}
                  >
                    <div className="sig-hint">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M12 20h9" />
                        <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                      </svg>
                      {selectedApp.status === 'PENDING_TTD'
                        ? 'Klik di sini untuk mengaktifkan tanda tangan digital'
                        : 'Sudah ditandatangani secara digital'}
                    </div>
                    <div className="sig-done">{user?.name || 'Kaprodi Test'}</div>
                  </div>
                </div>

                {selectedApp.status === 'PENDING_TTD' && (
                  <div style={{ marginTop: '1.25rem' }}>
                    <label className="field-label" htmlFor="noteField">
                      Catatan / Alasan Pengembalian{' '}
                      <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>
                        (Wajib diisi jika mengembalikan)
                      </span>
                    </label>
                    <textarea
                      id="noteField"
                      className="form-control"
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder="Masukkan catatan perbaikan bila dokumen dikembalikan..."
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="modal-foot">
              <span
                className={`badge ${
                  selectedApp.status === 'PENDING_TTD'
                    ? 'badge-warning'
                    : selectedApp.status === 'DITOLAK'
                    ? 'badge-danger'
                    : 'badge-success'
                }`}
              >
                <span className="pip" />
                {selectedApp.status === 'PENDING_TTD'
                  ? 'Menunggu Tindakan'
                  : selectedApp.status === 'DITOLAK'
                  ? 'Dikembalikan'
                  : 'Ditandatangani (Selesai)'}
              </span>

              <span className="spacer" />

              <button className="btn btn-secondary" onClick={closeModal} disabled={actionLoading}>
                Tutup
              </button>

              {selectedApp.status === 'PENDING_TTD' && (
                <>
                  <button
                    className="btn btn-danger"
                    onClick={handleReturn}
                    disabled={actionLoading}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M3 3v5h5" />
                      <path d="M3.05 13A9 9 0 1 0 6 5.3L3 8" />
                    </svg>
                    Kembalikan
                  </button>
                  <button
                    className="btn btn-success"
                    onClick={handleSign}
                    disabled={actionLoading}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 20h9" />
                      <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                    </svg>
                    {actionLoading ? 'Menandatangani...' : 'Tanda Tangani'}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ============ TOASTS ============ */}
      <div className="kaprodi-toast-stack">
        {toasts.map((t) => (
          <div key={t.id} className={`kaprodi-toast ${t.type}`}>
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
              ) : t.type === 'warning' ? (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 3v5h5" />
                  <path d="M3.05 13A9 9 0 1 0 6 5.3L3 8" />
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
