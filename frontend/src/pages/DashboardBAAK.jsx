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
  if (type === 'skl') return 'Surat Keterangan Lulus (SKL)';
  return type.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

const REJECT_TEMPLATES = [
  'Lampiran berkas persyaratan buram atau tidak dapat dibaca.',
  'Kartu Rencana Studi (KRS) tidak sesuai dengan semester aktif berjalan.',
  'Persyaratan surat keterangan belum lengkap diunggah.',
  'Tujuan atau keperluan surat belum dicantumkan secara jelas.',
  'NIM atau program studi tidak sesuai dengan pangkalan data universitas.',
];

const DOC_TYPES_INFO = [
  {
    id: 'surat_aktif_kuliah',
    title: 'Surat Keterangan Aktif Kuliah',
    code: 'SK-AK',
    desc: 'Surat resmi untuk keperluan BPJS, beasiswa, tunjangan gaji instansi/PNS orang tua, atau permohonan magang.',
    requirements: ['Kartu Rencana Studi (KRS) Semester Berjalan', 'Kartu Tanda Mahasiswa (KTM)'],
    sla: '1 Hari Kerja',
    signer: 'Ketua Program Studi (Kaprodi)',
  },
  {
    id: 'skl',
    title: 'Surat Keterangan Lulus (SKL)',
    code: 'SK-LULUS',
    desc: 'Surat keterangan sementara setelah lulus sidang dan yudisium sebelum ijazah dan transkrip resmi diterbitkan.',
    requirements: ['Berita Acara Yudisium / Kelulusan', 'Surat Bebas Perpustakaan', 'Surat Bebas Administrasi Keuangan'],
    sla: '2 - 3 Hari Kerja',
    signer: 'Ketua Program Studi & Dekan',
  },
];

export default function DashboardBAAK() {
  const { user, logout } = useAuth();
  const {
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
    clearNotifications,
    lastUpdate,
  } = useNotifications();

  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // UI state
  const [filter, setFilter] = useState('all'); // all, pending, approved, rejected
  const [typeFilter, setTypeFilter] = useState('all'); // all, surat_aktif_kuliah, skl
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('newest'); // newest, oldest, name, status
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem('veridoc-theme') || 'light');
  const [notifOpen, setNotifOpen] = useState(false);

  // Detail Modal & Review
  const [selectedApp, setSelectedApp] = useState(null);
  const [selectedTimeline, setSelectedTimeline] = useState([]);
  const [modalTab, setModalTab] = useState('preview'); // 'preview' | 'timeline'
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  // Sub-Modals
  const [studentsModalOpen, setStudentsModalOpen] = useState(false);
  const [studentsList, setStudentsList] = useState([]);
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [studentsSearch, setStudentsSearch] = useState('');

  const [docTypesModalOpen, setDocTypesModalOpen] = useState(false);
  const [helpModalOpen, setHelpModalOpen] = useState(false);

  // Bulk confirmation dialogs
  const [bulkApproveModalOpen, setBulkApproveModalOpen] = useState(false);
  const [bulkRejectModalOpen, setBulkRejectModalOpen] = useState(false);
  const [bulkRejectReason, setBulkRejectReason] = useState('');

  // Toasts
  const [toasts, setToasts] = useState([]);
  const searchInputRef = useRef(null);
  const notifDropdownRef = useRef(null);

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
    }, 3800);
  };

  // Keyboard shortcut '/' to search, Esc to close modals
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (isModalOpen) closeModal();
        if (studentsModalOpen) setStudentsModalOpen(false);
        if (docTypesModalOpen) setDocTypesModalOpen(false);
        if (helpModalOpen) setHelpModalOpen(false);
        if (bulkApproveModalOpen) setBulkApproveModalOpen(false);
        if (bulkRejectModalOpen) setBulkRejectModalOpen(false);
        if (notifOpen) setNotifOpen(false);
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
  }, [
    isModalOpen,
    studentsModalOpen,
    docTypesModalOpen,
    helpModalOpen,
    bulkApproveModalOpen,
    bulkRejectModalOpen,
    notifOpen,
    sidebarOpen,
  ]);

  // Click outside to close notification dropdown
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifDropdownRef.current && !notifDropdownRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    if (notifOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [notifOpen]);

  // Fetch applications
  useEffect(() => {
    fetchApplications();
  }, [lastUpdate]);

  const fetchApplications = async (showToast = false) => {
    try {
      setLoading(true);
      setError('');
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

  // Fetch students for Student Modal
  const openStudentsModal = async () => {
    setStudentsModalOpen(true);
    setStudentsLoading(true);
    try {
      let res;
      try {
        res = await api.get('/baak/applications/students');
      } catch {
        res = await api.get('/baak/students');
      }
      setStudentsList(res.data?.data?.students || []);
    } catch {
      // Fallback: extract students from applications list
      const studentMap = new Map();
      applications.forEach((app) => {
        const u = app.user;
        if (!u || !u.name) return;
        const key = u.email || u.id;
        if (!studentMap.has(key)) {
          studentMap.set(key, {
            id: u.id || key,
            name: u.name,
            email: u.email,
            nim: app.data_fields?.nim || '-',
            prodi: app.data_fields?.program_studi || app.data_fields?.prodi || '-',
            totalApplications: 1,
            pendingCount: app.status === 'PENDING_VERIFIKASI' ? 1 : 0,
            approvedCount: app.status === 'PENDING_TTD' || app.status === 'SELESAI' ? 1 : 0,
            rejectedCount: app.status === 'DITOLAK' ? 1 : 0,
          });
        } else {
          const item = studentMap.get(key);
          item.totalApplications += 1;
          if (app.status === 'PENDING_VERIFIKASI') item.pendingCount += 1;
          else if (app.status === 'PENDING_TTD' || app.status === 'SELESAI') item.approvedCount += 1;
          else if (app.status === 'DITOLAK') item.rejectedCount += 1;
        }
      });
      setStudentsList(Array.from(studentMap.values()));
    } finally {
      setStudentsLoading(false);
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
      setSelectedTimeline(res.data?.data?.timeline || []);
      setRejectReason('');
      setModalTab('preview');
      setIsModalOpen(true);
    } catch {
      addToast('Gagal memuat detail permohonan', 'danger');
    }
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setSelectedApp(null);
    setSelectedTimeline([]);
    setRejectReason('');
  };

  const handleVerify = async (action) => {
    if (action === 'reject' && !rejectReason.trim()) {
      addToast('Alasan penolakan wajib diisi sebelum menolak!', 'danger');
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

  // Bulk actions using backend bulk endpoint or parallel fallback
  const executeBulkAction = async (action, reason = '') => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;

    try {
      setActionLoading(true);
      try {
        await api.post('/baak/applications/bulk-verify', {
          ids,
          action,
          reason: action === 'reject' ? reason.trim() : undefined,
        });
      } catch {
        // Fallback to sequential verify
        for (const id of ids) {
          try {
            await api.post(`/baak/applications/${id}/verify`, {
              action,
              reason: action === 'reject' ? reason.trim() : undefined,
            });
          } catch {}
        }
      }

      addToast(
        `${ids.length} dokumen berhasil ${action === 'forward' ? 'diteruskan ke Kaprodi' : 'ditolak'}.`,
        action === 'forward' ? 'success' : 'danger'
      );
      setSelectedIds(new Set());
      setBulkApproveModalOpen(false);
      setBulkRejectModalOpen(false);
      setBulkRejectReason('');
      fetchApplications();
    } catch {
      addToast('Gagal memproses aksi massal.', 'danger');
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenFile = async (appId, file) => {
    try {
      const filename = (file.path || file.filename || '')
        .replace(/^uploads[/\\]+/, '')
        .replace(/^uploads\\\\+/, '');
      const res = await api.get(`/applications/${appId}/files/${filename}`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: res.headers['content-type'] || 'application/pdf' }));
      window.open(url, '_blank');
    } catch {
      addToast('Gagal memuat berkas lampiran.', 'danger');
    }
  };

  const handleExportReport = () => {
    if (filteredList.length === 0) {
      addToast('Tidak ada data dalam filter saat ini untuk diekspor.', 'info');
      return;
    }

    const headers = [
      'ID Permohonan',
      'Nama Mahasiswa',
      'Email',
      'NIM',
      'Program Studi',
      'Jenis Surat',
      'Tujuan / Keperluan',
      'Status',
      'Tanggal Pengajuan',
      'Alasan Penolakan',
    ];

    const rows = filteredList.map((app) => [
      `"${app.id}"`,
      `"${app.user?.name || '-'}"`,
      `"${app.user?.email || '-'}"`,
      `"${app.data_fields?.nim || '-'}"`,
      `"${app.data_fields?.program_studi || app.data_fields?.prodi || '-'}"`,
      `"${formatJenisSurat(app.jenis_surat)}"`,
      `"${app.data_fields?.tujuan || app.data_fields?.keperluan || '-'}"`,
      `"${app.status}"`,
      `"${new Date(app.created_at).toLocaleString('id-ID')}"`,
      `"${app.rejection_reason ? app.rejection_reason.replace(/"/g, '""') : '-'}"`,
    ]);

    // Add UTF-8 BOM so Indonesian chars render cleanly in MS Excel
    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `laporan-verifikasi-baak-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    addToast('Laporan berhasil diekspor ke format CSV.', 'success');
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

    // Filter by status tab
    if (filter === 'pending') {
      list = list.filter((a) => a.status === 'PENDING_VERIFIKASI');
    } else if (filter === 'approved') {
      list = list.filter((a) => a.status === 'PENDING_TTD' || a.status === 'SELESAI');
    } else if (filter === 'rejected') {
      list = list.filter((a) => a.status === 'DITOLAK');
    }

    // Filter by document type
    if (typeFilter !== 'all') {
      list = list.filter((a) => a.jenis_surat === typeFilter);
    }

    // Filter by search query
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter((a) => {
        const name = (a.user?.name || '').toLowerCase();
        const email = (a.user?.email || '').toLowerCase();
        const nim = String(a.data_fields?.nim || '').toLowerCase();
        const prodi = String(a.data_fields?.program_studi || a.data_fields?.prodi || '').toLowerCase();
        const type = formatJenisSurat(a.jenis_surat).toLowerCase();
        const id = (a.id || '').toLowerCase();
        return (
          name.includes(q) ||
          email.includes(q) ||
          nim.includes(q) ||
          prodi.includes(q) ||
          type.includes(q) ||
          id.includes(q)
        );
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
  }, [applications, filter, typeFilter, searchQuery, sortBy]);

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

  // Filtered students in Student Modal
  const filteredStudents = useMemo(() => {
    const q = studentsSearch.trim().toLowerCase();
    if (!q) return studentsList;
    return studentsList.filter(
      (s) =>
        (s.name || '').toLowerCase().includes(q) ||
        (s.email || '').toLowerCase().includes(q) ||
        String(s.nim || '').toLowerCase().includes(q) ||
        String(s.prodi || '').toLowerCase().includes(q)
    );
  }, [studentsList, studentsSearch]);

  return (
    <div className="baak-app">
      {/* ============ SIDEBAR ============ */}
      <aside className={`baak-sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="brand">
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
              {counts.all > 0 && <span className="nav-badge" style={{ background: 'var(--surface-container)', color: 'var(--text-secondary)' }}>{counts.all}</span>}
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
              {counts.approved > 0 && <span className="nav-badge" style={{ background: 'var(--success-color)' }}>{counts.approved}</span>}
            </button>
            <button
              className={`nav-item ${filter === 'rejected' ? 'active' : ''}`}
              onClick={() => {
                setFilter('rejected');
                setSidebarOpen(false);
              }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="9" />
                <line x1="15" y1="9" x2="9" y2="15" />
                <line x1="9" y1="9" x2="15" y2="15" />
              </svg>
              Riwayat Ditolak
              {counts.rejected > 0 && <span className="nav-badge" style={{ background: 'var(--danger-color)' }}>{counts.rejected}</span>}
            </button>
          </div>

          <div className="nav-section">
            <div className="nav-title">Kelola</div>
            <button
              className="nav-item"
              onClick={() => {
                openStudentsModal();
                setSidebarOpen(false);
              }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
              Data Mahasiswa
            </button>
            <button
              className="nav-item"
              onClick={() => {
                setDocTypesModalOpen(true);
                setSidebarOpen(false);
              }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 4h16v16H4z" />
                <path d="M4 9h16" />
                <path d="M9 20V9" />
              </svg>
              Jenis Surat & Template
            </button>
          </div>

          <div className="nav-section">
            <div className="nav-title">Sistem</div>
            <button
              className="nav-item"
              onClick={() => {
                setHelpModalOpen(true);
                setSidebarOpen(false);
              }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
                <line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
              Panduan & SOP BAAK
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
              <div className="user-chip-role">Verifikator · Logout ↗</div>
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
              placeholder="Cari mahasiswa, NIM, prodi, atau jenis surat… (Tekan /)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Cari dokumen"
            />
            {searchQuery ? (
              <button
                type="button"
                className="search-clear-btn"
                onClick={() => setSearchQuery('')}
                title="Hapus pencarian"
              >
                ✕
              </button>
            ) : (
              <span className="kbd">/</span>
            )}
          </div>

          <div className="topbar-spacer" />

          {/* Theme toggle */}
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

          {/* Notification dropdown (gaya Dashboard Mahasiswa) */}
          <div className="baak-notif-wrap" ref={notifDropdownRef}>
            <button
              className="icon-btn"
              aria-label={`Notifikasi (${unreadCount} belum dibaca)`}
              onClick={() => setNotifOpen((prev) => !prev)}
              title="Notifikasi"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
              {unreadCount > 0 ? (
                <span className="baak-notif-badge">{unreadCount > 9 ? '9+' : unreadCount}</span>
              ) : null}
            </button>

            {notifOpen && (
              <div className="baak-notif-dropdown">
                <div className="baak-notif-head">
                  <div className="baak-notif-title">
                    <span>Notifikasi</span>
                    {unreadCount > 0 && <span className="baak-notif-pill">{unreadCount} baru</span>}
                  </div>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      className="baak-notif-action"
                      onClick={() => markAllAsRead && markAllAsRead()}
                    >
                      Tandai dibaca
                    </button>
                  )}
                </div>

                <div className="baak-notif-list">
                  {notifications.length === 0 ? (
                    <div className="baak-notif-empty">
                      <div className="baak-notif-empty-icon">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                        </svg>
                      </div>
                      <div className="baak-notif-empty-title">Belum ada notifikasi</div>
                      <div className="baak-notif-empty-desc">
                        Pemberitahuan perubahan status permohonan surat akan muncul secara live di sini.
                      </div>
                    </div>
                  ) : (
                    notifications.map((item) => {
                      const isDone = item.status === 'SELESAI';
                      const isReject = item.status === 'DITOLAK';
                      const cls = isDone ? 'completed' : isReject ? 'rejected' : 'pending';

                      return (
                        <button
                          key={item.id}
                          type="button"
                          className={`baak-notif-item ${!item.read ? 'unread' : ''}`}
                          onClick={() => {
                            if (!item.read && markAsRead) {
                              markAsRead(item.id);
                            }
                            if (item.documentId) {
                              openDetail(item.documentId);
                            }
                            setNotifOpen(false);
                          }}
                        >
                          <div className={`baak-notif-icon ${cls}`}>
                            {isDone ? (
                              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                <polyline points="20 6 9 17 4 12" />
                              </svg>
                            ) : isReject ? (
                              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                <line x1="18" y1="6" x2="6" y2="18" />
                                <line x1="6" y1="6" x2="18" y2="18" />
                              </svg>
                            ) : (
                              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                <circle cx="12" cy="12" r="9" />
                                <polyline points="12 7 12 12 15 14" />
                              </svg>
                            )}
                          </div>
                          <div className="baak-notif-body">
                            <div className="baak-notif-item-title">
                              <span>{item.title}</span>
                              {!item.read && <span className="unread-dot" />}
                            </div>
                            <div className="baak-notif-item-msg">{item.message}</div>
                            <div className="baak-notif-time">{relTime(item.timestamp)}</div>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>

                <div className="baak-notif-footer">
                  <button
                    type="button"
                    className="baak-notif-all"
                    onClick={() => {
                      setFilter('all');
                      setNotifOpen(false);
                    }}
                  >
                    Semua Permohonan
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="9 18 15 12 9 6" />
                    </svg>
                  </button>
                  {notifications.length > 0 && (
                    <button
                      type="button"
                      className="baak-notif-clear"
                      onClick={() => clearNotifications && clearNotifications()}
                    >
                      Bersihkan
                    </button>
                  )}
                </div>
              </div>
            )}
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
                Ekspor Laporan (CSV)
              </button>
            </div>
          </div>

          {error && (
            <div style={{ padding: '.85rem 1.25rem', background: 'var(--danger-soft)', color: 'var(--danger-color)', borderRadius: '12px', marginBottom: '1.25rem', fontSize: '.845rem', fontWeight: 500 }}>
              {error}
            </div>
          )}

          {/* Interactive Stat Cards */}
          <div className="stat-grid animate" style={{ animationDelay: '.05s' }}>
            <div
              className={`stat-card clickable ${filter === 'pending' ? 'active' : ''}`}
              style={{ '--glow': 'rgba(183,126,26,.18)' }}
              onClick={() => setFilter('pending')}
              title="Klik untuk menyaring dokumen Menunggu Verifikasi"
            >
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
                <span>(Klik untuk filter)</span>
              </div>
            </div>

            <div
              className={`stat-card clickable ${filter === 'approved' ? 'active' : ''}`}
              style={{ '--glow': 'rgba(46,125,79,.18)' }}
              onClick={() => setFilter('approved')}
              title="Klik untuk menyaring dokumen Disetujui / Selesai"
            >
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
                  Diteruskan ke Kaprodi
                </span>
              </div>
            </div>

            <div
              className={`stat-card clickable ${filter === 'rejected' ? 'active' : ''}`}
              style={{ '--glow': 'rgba(179,38,30,.18)' }}
              onClick={() => setFilter('rejected')}
              title="Klik untuk menyaring dokumen Ditolak"
            >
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
                <span className="trend down">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                  Perlu Revisi
                </span>
              </div>
            </div>

            <div
              className={`stat-card clickable ${filter === 'all' ? 'active' : ''}`}
              style={{ '--glow': 'rgba(26,86,219,.18)' }}
              onClick={() => setFilter('all')}
              title="Klik untuk melihat semua pengajuan"
            >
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
                <span className="trend flat">Total</span> Dokumen Terdaftar
              </div>
            </div>
          </div>

          {/* Main Panel */}
          <section className="panel animate" style={{ animationDelay: '.1s' }}>
            <div className="panel-head">
              <div className="panel-title">
                Daftar Pengajuan
                <span className="count-pill">{filteredList.length}</span>
                {typeFilter !== 'all' && (
                  <span style={{ fontSize: '.72rem', color: 'var(--text-muted)', marginLeft: '.4rem' }}>
                    ({formatJenisSurat(typeFilter)})
                  </span>
                )}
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

                {/* Filter by Jenis Dokumen */}
                <select
                  className="select"
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                  aria-label="Filter jenis surat"
                  title="Filter jenis surat"
                >
                  <option value="all">Semua Jenis Surat</option>
                  <option value="surat_aktif_kuliah">Surat Aktif Kuliah</option>
                  <option value="skl">Surat Keterangan Lulus (SKL)</option>
                </select>

                {/* Sorting */}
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
                    const prodi = app.data_fields?.program_studi || app.data_fields?.prodi || 'Program Studi';

                    let badgeCls = 'badge-warning';
                    let badgeLabel = 'Menunggu';
                    if (app.status === 'PENDING_TTD') {
                      badgeCls = 'badge-info';
                      badgeLabel = 'Menunggu TTD Kaprodi';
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
                            {relTime(app.created_at)} · {fileCount} berkas lampiran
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
                <p>Coba sesuaikan kata kunci pencarian atau reset filter kategori.</p>
                {(searchQuery || typeFilter !== 'all' || filter !== 'all') && (
                  <button
                    className="btn btn-secondary btn-sm"
                    style={{ marginTop: '.6rem' }}
                    onClick={() => {
                      setSearchQuery('');
                      setTypeFilter('all');
                      setFilter('all');
                    }}
                  >
                    Reset Semua Filter
                  </button>
                )}
              </div>
            )}
          </section>
        </main>
      </div>

      {/* ============ BULK ACTION FLOATING BAR ============ */}
      <div className={`bulk-bar ${selectedIds.size > 0 ? 'show' : ''}`}>
        <span className="bulk-count">
          <strong>{selectedIds.size}</strong> dokumen dipilih
        </span>
        <span className="divider" />
        <div className="bulk-actions">
          <button
            className="btn btn-sm btn-approve"
            onClick={() => setBulkApproveModalOpen(true)}
            disabled={actionLoading}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
            Setujui Terpilih
          </button>
          <button
            className="btn btn-sm btn-reject"
            onClick={() => {
              setBulkRejectReason('');
              setBulkRejectModalOpen(true);
            }}
            disabled={actionLoading}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
            Tolak Terpilih
          </button>
          <button className="btn btn-sm" onClick={() => setSelectedIds(new Set())}>
            Batal
          </button>
        </div>
      </div>

      {/* ============ BULK APPROVE CONFIRMATION MODAL ============ */}
      {bulkApproveModalOpen && (
        <div className="modal-overlay show" onClick={(e) => e.target.classList.contains('modal-overlay') && setBulkApproveModalOpen(false)}>
          <div className="modal" style={{ maxWidth: 480 }}>
            <div className="modal-head">
              <h3>Konfirmasi Persetujuan Masal</h3>
              <button className="icon-btn" onClick={() => setBulkApproveModalOpen(false)} aria-label="Tutup">
                ✕
              </button>
            </div>
            <div style={{ padding: '1.25rem 1.5rem', fontSize: '.875rem', lineHeight: 1.6 }}>
              <p>
                Anda akan meneruskan <strong>{selectedIds.size}</strong> dokumen permohonan ke Kaprodi untuk ditandatangani.
              </p>
              <p style={{ marginTop: '.5rem', color: 'var(--text-secondary)' }}>
                Pastikan Anda telah memeriksa keabsahan lampiran dan data mahasiswa sebelum melanjutkan.
              </p>
            </div>
            <div className="modal-foot">
              <span className="spacer" />
              <button className="btn btn-secondary" onClick={() => setBulkApproveModalOpen(false)} disabled={actionLoading}>
                Batal
              </button>
              <button
                className="btn btn-success"
                onClick={() => executeBulkAction('forward')}
                disabled={actionLoading}
              >
                {actionLoading ? 'Memproses...' : 'Ya, Teruskan ke Kaprodi'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============ BULK REJECT MODAL ============ */}
      {bulkRejectModalOpen && (
        <div className="modal-overlay show" onClick={(e) => e.target.classList.contains('modal-overlay') && setBulkRejectModalOpen(false)}>
          <div className="modal" style={{ maxWidth: 520 }}>
            <div className="modal-head">
              <h3>Konfirmasi Penolakan Masal</h3>
              <button className="icon-btn" onClick={() => setBulkRejectModalOpen(false)} aria-label="Tutup">
                ✕
              </button>
            </div>
            <div style={{ padding: '1.25rem 1.5rem' }}>
              <p style={{ fontSize: '.875rem', marginBottom: '.75rem' }}>
                Masukkan alasan penolakan untuk <strong>{selectedIds.size}</strong> dokumen terpilih:
              </p>
              <div className="reject-template-chips">
                {REJECT_TEMPLATES.map((tmpl, idx) => (
                  <button
                    key={idx}
                    type="button"
                    className="template-chip"
                    onClick={() => setBulkRejectReason(tmpl)}
                  >
                    + {tmpl.slice(0, 32)}…
                  </button>
                ))}
              </div>
              <textarea
                className="form-control"
                placeholder="Tuliskan catatan revisi atau alasan penolakan secara jelas..."
                value={bulkRejectReason}
                onChange={(e) => setBulkRejectReason(e.target.value)}
                style={{ minHeight: 90 }}
              />
            </div>
            <div className="modal-foot">
              <span className="spacer" />
              <button className="btn btn-secondary" onClick={() => setBulkRejectModalOpen(false)} disabled={actionLoading}>
                Batal
              </button>
              <button
                className="btn btn-danger"
                onClick={() => {
                  if (!bulkRejectReason.trim()) {
                    addToast('Alasan penolakan wajib diisi!', 'danger');
                    return;
                  }
                  executeBulkAction('reject', bulkRejectReason);
                }}
                disabled={actionLoading}
              >
                {actionLoading ? 'Memproses...' : 'Tolak Dokumen Terpilih'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============ MODAL DETAIL & REVIEW ============ */}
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
                ✕
              </button>
            </div>

            {/* Modal Tabs */}
            <div className="baak-modal-tabs">
              <button
                type="button"
                className={`baak-tab-btn ${modalTab === 'preview' ? 'active' : ''}`}
                onClick={() => setModalTab('preview')}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <path d="M14 2v6h6" />
                </svg>
                Pratinjau Surat & Berkas
              </button>
              <button
                type="button"
                className={`baak-tab-btn ${modalTab === 'timeline' ? 'active' : ''}`}
                onClick={() => setModalTab('timeline')}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
                Riwayat & Log Audit ({selectedTimeline.length})
              </button>
            </div>

            <div className="modal-body">
              {/* LEFT COLUMN: Tab Preview / Timeline */}
              <div>
                {modalTab === 'preview' ? (
                  <>
                    <div className="section-label">Pratinjau Draft Surat Resmi</div>
                    {/* Official Letter Preview Sheet */}
                    <div className="baak-letter-preview">
                      <div className="baak-letter-kop">
                        <div className="kop-emblem">VD</div>
                        <div className="baak-letter-kop-text">
                          <div className="dept">Kementerian Pendidikan, Riset, dan Teknologi</div>
                          <div className="univ">UNIVERSITAS VERIDOC INDONESIA</div>
                          <div className="fac">Biro Administrasi Akademik & Kemahasiswaan (BAAK)</div>
                          <div className="addr">Jl. Kampus Terpadu No. 1, Gedung Rektorat Lt. 1 · veridoc@ac.id</div>
                        </div>
                      </div>

                      <div className="baak-letter-heading">
                        <div className="baak-letter-title">
                          {selectedApp.jenis_surat === 'skl' ? 'SURAT KETERANGAN LULUS' : 'SURAT KETERANGAN AKTIF KULIAH'}
                        </div>
                        <div className="baak-letter-nomor">
                          Nomor: {selectedApp.id.slice(0, 4)}/BAAK-VD/{new Date(selectedApp.created_at).getFullYear()}
                        </div>
                      </div>

                      <div className="baak-letter-body">
                        <p style={{ marginBottom: '.5rem' }}>
                          Kepala Bagian Administrasi Akademik dan Kemahasiswaan Universitas VeriDoc dengan ini menerangkan bahwa:
                        </p>
                        <table className="baak-letter-table">
                          <tbody>
                            <tr>
                              <td className="lbl">Nama Lengkap</td>
                              <td className="sep">:</td>
                              <td className="val">{selectedApp.user?.name || selectedApp.data_fields?.nama_lengkap || '-'}</td>
                            </tr>
                            <tr>
                              <td className="lbl">Nomor Induk Mahasiswa (NIM)</td>
                              <td className="sep">:</td>
                              <td className="val">{selectedApp.data_fields?.nim || '-'}</td>
                            </tr>
                            <tr>
                              <td className="lbl">Program Studi</td>
                              <td className="sep">:</td>
                              <td className="val">{selectedApp.data_fields?.program_studi || selectedApp.data_fields?.prodi || '-'}</td>
                            </tr>
                            <tr>
                              <td className="lbl">Semester / T.A.</td>
                              <td className="sep">:</td>
                              <td className="val">
                                Semester {selectedApp.data_fields?.semester || '-'} / {selectedApp.data_fields?.tahun_akademik || '2025/2026'}
                              </td>
                            </tr>
                            <tr>
                              <td className="lbl">Keperluan</td>
                              <td className="sep">:</td>
                              <td className="val">{selectedApp.data_fields?.tujuan || selectedApp.data_fields?.keperluan || '-'}</td>
                            </tr>
                          </tbody>
                        </table>
                        <p style={{ marginTop: '.6rem' }}>
                          Demikian surat keterangan ini diberikan dengan sebenar-benarnya untuk dapat dipergunakan sebagaimana mestinya.
                        </p>
                      </div>

                      <div className="baak-letter-stamp-watermark">
                        {selectedApp.status === 'SELESAI'
                          ? 'DOKUMEN RESMI · SAH'
                          : selectedApp.status === 'DITOLAK'
                          ? 'DITOLAK · REVISI'
                          : 'DRAFT VERIFIKASI BAAK'}
                      </div>
                    </div>

                    {/* Button to view signed PDF if completed */}
                    {selectedApp.status === 'SELESAI' && (
                      <div style={{ marginTop: '.85rem' }}>
                        <a
                          href={`/api/verify/${selectedApp.id}/pdf`}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-secondary btn-sm"
                          style={{ width: '100%', justifyContent: 'center' }}
                        >
                          📄 Buka PDF Resmi Bertanda Tangan Digital ↗
                        </a>
                      </div>
                    )}

                    {/* Real Attachment list */}
                    <div style={{ marginTop: '1.25rem' }}>
                      <div style={{ fontSize: '.75rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '.35rem' }}>
                        Berkas Persyaratan Lampiran ({Array.isArray(selectedApp.data_fields?.uploaded_files) ? selectedApp.data_fields.uploaded_files.length : 0})
                      </div>
                      {selectedApp.data_fields?.uploaded_files && Array.isArray(selectedApp.data_fields.uploaded_files) && selectedApp.data_fields.uploaded_files.length > 0 ? (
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
                              </svg>
                              <span style={{ flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {file.originalName || file.originalname || `Berkas Lampiran ${idx + 1}`}
                              </span>
                              <span style={{ fontSize: '.7rem', color: 'var(--text-muted)' }}>Buka ↗</span>
                            </button>
                          ))}
                        </div>
                      ) : (
                        <p style={{ fontSize: '.75rem', color: 'var(--text-muted)', marginTop: '.4rem' }}>
                          Tidak ada berkas lampiran tambahan yang diunggah.
                        </p>
                      )}
                    </div>
                  </>
                ) : (
                  /* Timeline Tab */
                  <div>
                    <div className="section-label">Riwayat & Log Audit Dokumen</div>
                    <div className="baak-timeline" style={{ marginTop: '.85rem' }}>
                      {/* Step 1: Created */}
                      <div className="baak-timeline-item">
                        <div className="baak-timeline-dot" style={{ background: 'var(--primary-color)' }} />
                        <div className="baak-timeline-title">Permohonan Diajukan</div>
                        <div className="baak-timeline-meta">
                          {fmtDate(selectedApp.created_at)} ({relTime(selectedApp.created_at)}) · Oleh {selectedApp.user?.name}
                        </div>
                        <div className="baak-timeline-desc">
                          Mahasiswa mengajukan permohonan <strong>{formatJenisSurat(selectedApp.jenis_surat)}</strong>.
                        </div>
                      </div>

                      {/* Timeline entries from audit logs */}
                      {selectedTimeline.map((log) => {
                        const isReject = log.action.includes('REJECT');
                        const isForward = log.action.includes('FORWARD');
                        const isSign = log.action.includes('SIGN');

                        return (
                          <div key={log.id} className="baak-timeline-item">
                            <div
                              className="baak-timeline-dot"
                              style={{
                                background: isReject
                                  ? 'var(--danger-color)'
                                  : isSign
                                  ? 'var(--success-color)'
                                  : isForward
                                  ? 'var(--info-color)'
                                  : 'var(--primary-color)',
                              }}
                            />
                            <div className="baak-timeline-title">
                              {isReject
                                ? 'Permohonan Ditolak'
                                : isSign
                                ? 'Ditandatangani Digital (Selesai)'
                                : isForward
                                ? 'Diverifikasi BAAK & Diteruskan ke Kaprodi'
                                : log.action}
                            </div>
                            <div className="baak-timeline-meta">
                              {fmtDate(log.timestamp)} · Aktor: {log.actor?.name || 'Sistem'} ({log.actor?.role || 'User'})
                            </div>
                            {log.details?.reason && (
                              <div className="baak-timeline-desc" style={{ borderLeftColor: isReject ? 'var(--danger-color)' : 'var(--primary-color)' }}>
                                Catatan: {log.details.reason}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* RIGHT COLUMN: Detail Pengajuan & Review Form */}
              <div>
                <div className="section-label">Detail Permohonan</div>
                <div className="info-list">
                  <div className="info-row">
                    <span className="k">ID Pengajuan</span>
                    <span className="v" style={{ fontFamily: 'monospace' }}>{selectedApp.id}</span>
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
                      Catatan Verifikator / Alasan Penolakan{' '}
                      <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>
                        (Wajib diisi jika menolak)
                      </span>
                    </label>

                    {/* Quick reason template chips */}
                    <div style={{ fontSize: '.72rem', color: 'var(--text-muted)', marginBottom: '.25rem' }}>
                      Pilih alasan cepat:
                    </div>
                    <div className="reject-template-chips">
                      {REJECT_TEMPLATES.map((tmpl, idx) => (
                        <button
                          key={idx}
                          type="button"
                          className="template-chip"
                          onClick={() => setRejectReason(tmpl)}
                          title="Klik untuk mengisi alasan ini"
                        >
                          + {tmpl.slice(0, 34)}…
                        </button>
                      ))}
                    </div>

                    <textarea
                      id="noteField"
                      className="form-control"
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder="Tuliskan catatan verifikasi atau alasan penolakan jika berkas tidak sesuai..."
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
                  ? 'Menunggu Verifikasi'
                  : selectedApp.status === 'DITOLAK'
                  ? 'Ditolak'
                  : selectedApp.status === 'PENDING_TTD'
                  ? 'Diteruskan ke Kaprodi'
                  : 'Selesai'}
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
                    Tolak Permohonan
                  </button>
                  <button
                    className="btn btn-success"
                    onClick={() => handleVerify('forward')}
                    disabled={actionLoading}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                    Teruskan ke Kaprodi (Valid)
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ============ MODAL: DATA MAHASISWA ============ */}
      {studentsModalOpen && (
        <div className="modal-overlay show" onClick={(e) => e.target.classList.contains('modal-overlay') && setStudentsModalOpen(false)}>
          <div className="modal baak-submodal">
            <div className="modal-head">
              <h3>Data Mahasiswa Terdaftar</h3>
              <button className="icon-btn" onClick={() => setStudentsModalOpen(false)} aria-label="Tutup">
                ✕
              </button>
            </div>
            <div style={{ padding: '1.25rem 1.5rem', maxHeight: '75vh', overflowY: 'auto' }}>
              <div className="search-wrap" style={{ maxWidth: '100%', marginBottom: '1rem' }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <circle cx="11" cy="11" r="7" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <input
                  type="text"
                  className="search-input"
                  placeholder="Cari mahasiswa berdasarkan nama, NIM, atau prodi…"
                  value={studentsSearch}
                  onChange={(e) => setStudentsSearch(e.target.value)}
                />
              </div>

              {studentsLoading ? (
                <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                  Memuat data mahasiswa…
                </div>
              ) : filteredStudents.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                  Tidak ada mahasiswa yang cocok dengan pencarian.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '.65rem' }}>
                  {filteredStudents.map((st) => (
                    <div key={st.id} className="baak-student-card">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '.75rem' }}>
                        <div className="avatar" style={{ background: avatarColor(st.name) }}>
                          {initials(st.name)}
                        </div>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '.875rem' }}>{st.name}</div>
                          <div style={{ fontSize: '.75rem', color: 'var(--text-muted)' }}>
                            {st.nim !== '-' ? st.nim : 'NIM -'} · {st.prodi} · {st.email}
                          </div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '.85rem' }}>
                        <div style={{ textAlign: 'right', fontSize: '.75rem', color: 'var(--text-secondary)' }}>
                          <div><strong>{st.totalApplications}</strong> total pengajuan</div>
                          <div style={{ fontSize: '.7rem', color: 'var(--text-muted)' }}>
                            {st.pendingCount} menunggu · {st.approvedCount} disetujui
                          </div>
                        </div>
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => {
                            setSearchQuery(st.name);
                            setStudentsModalOpen(false);
                          }}
                        >
                          Lihat Pengajuan
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="modal-foot">
              <span style={{ fontSize: '.75rem', color: 'var(--text-muted)' }}>
                Total {filteredStudents.length} mahasiswa terdaftar di sistem.
              </span>
              <span className="spacer" />
              <button className="btn btn-secondary" onClick={() => setStudentsModalOpen(false)}>
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============ MODAL: JENIS SURAT & TEMPLATE ============ */}
      {docTypesModalOpen && (
        <div className="modal-overlay show" onClick={(e) => e.target.classList.contains('modal-overlay') && setDocTypesModalOpen(false)}>
          <div className="modal baak-submodal">
            <div className="modal-head">
              <h3>Katalog & Standar Jenis Surat</h3>
              <button className="icon-btn" onClick={() => setDocTypesModalOpen(false)} aria-label="Tutup">
                ✕
              </button>
            </div>
            <div style={{ padding: '1.25rem 1.5rem', maxHeight: '75vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {DOC_TYPES_INFO.map((dt) => (
                <div key={dt.id} className="baak-type-card">
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem' }}>
                    <div>
                      <span className="baak-type-badge">{dt.code}</span>
                      <h4 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '.35rem' }}>{dt.title}</h4>
                      <p style={{ fontSize: '.845rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>{dt.desc}</p>
                    </div>
                    <button
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        setTypeFilter(dt.id);
                        setDocTypesModalOpen(false);
                      }}
                    >
                      Filter Surat Ini
                    </button>
                  </div>
                  <div style={{ marginTop: '.85rem', paddingTop: '.75rem', borderTop: '1px dashed var(--border-color)', fontSize: '.78rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '.65rem' }}>
                    <div>
                      <strong style={{ color: 'var(--text-primary)' }}>Syarat Lampiran Wajib:</strong>
                      <ul style={{ margin: '.35rem 0 0 1.1rem', padding: 0, color: 'var(--text-secondary)' }}>
                        {dt.requirements.map((r, i) => (
                          <li key={i}>{r}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <div><strong style={{ color: 'var(--text-primary)' }}>Target SLA Verifikasi:</strong> <span style={{ color: 'var(--primary-color)', fontWeight: 600 }}>{dt.sla}</span></div>
                      <div style={{ marginTop: '.35rem' }}><strong style={{ color: 'var(--text-primary)' }}>Pejabat Penandatangan:</strong> <span style={{ color: 'var(--text-secondary)' }}>{dt.signer}</span></div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="modal-foot">
              <span className="spacer" />
              <button className="btn btn-secondary" onClick={() => setDocTypesModalOpen(false)}>
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============ MODAL: PANDUAN & SOP BAAK ============ */}
      {helpModalOpen && (
        <div className="modal-overlay show" onClick={(e) => e.target.classList.contains('modal-overlay') && setHelpModalOpen(false)}>
          <div className="modal baak-submodal">
            <div className="modal-head">
              <h3>Panduan Operasional & SOP Verifikasi BAAK</h3>
              <button className="icon-btn" onClick={() => setHelpModalOpen(false)} aria-label="Tutup">
                ✕
              </button>
            </div>
            <div style={{ padding: '1.25rem 1.5rem', maxHeight: '75vh', overflowY: 'auto', fontSize: '.875rem', lineHeight: 1.6 }}>
              <div style={{ marginBottom: '1.25rem' }}>
                <h4 style={{ fontSize: '.95rem', fontWeight: 700, color: 'var(--primary-color)', marginBottom: '.4rem' }}>
                  1. Alur Kerja Verifikasi Dokumen
                </h4>
                <p style={{ color: 'var(--text-secondary)' }}>
                  Setiap dokumen yang diajukan mahasiswa masuk ke antrean verifikasi BAAK dengan status <strong>PENDING_VERIFIKASI</strong>.
                  BAAK bertindak sebagai garda terdepan untuk memastikan keaslian berkas persyaratan dan kecocokan data akademik sebelum diteruskan ke Kaprodi untuk penandatanganan digital.
                </p>
              </div>

              <div style={{ marginBottom: '1.25rem' }}>
                <h4 style={{ fontSize: '.95rem', fontWeight: 700, color: 'var(--primary-color)', marginBottom: '.4rem' }}>
                  2. Standar Keputusan Verifikator
                </h4>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '.75rem', marginTop: '.5rem' }}>
                  <div style={{ background: 'var(--success-soft)', padding: '.75rem', borderRadius: 10, border: '1px solid var(--success-color)' }}>
                    <strong style={{ color: 'var(--success-color)' }}>✓ Teruskan ke Kaprodi (Valid)</strong>
                    <p style={{ fontSize: '.78rem', color: 'var(--text-primary)', marginTop: '.25rem' }}>
                      Pilih ini jika identitas mahasiswa cocok dengan database dan seluruh berkas lampiran (KRS/KTM/Berita Acara) terbaca jelas dan absah.
                    </p>
                  </div>
                  <div style={{ background: 'var(--danger-soft)', padding: '.75rem', borderRadius: 10, border: '1px solid var(--danger-color)' }}>
                    <strong style={{ color: 'var(--danger-color)' }}>✕ Tolak Permohonan (Reject)</strong>
                    <p style={{ fontSize: '.78rem', color: 'var(--text-primary)', marginTop: '.25rem' }}>
                      Pilih ini jika berkas buram, palsu, tidak lengkap, atau semester salah. <strong>Wajib</strong> menyertakan alasan penolakan yang informatif.
                    </p>
                  </div>
                </div>
              </div>

              <div style={{ marginBottom: '1.25rem' }}>
                <h4 style={{ fontSize: '.95rem', fontWeight: 700, color: 'var(--primary-color)', marginBottom: '.4rem' }}>
                  3. Shortcut Keyboard Cepat
                </h4>
                <ul style={{ margin: '.35rem 0 0 1.25rem', color: 'var(--text-secondary)', fontSize: '.8125rem' }}>
                  <li><kbd style={{ background: 'var(--surface-container)', padding: '2px 6px', borderRadius: 4, border: '1px solid var(--border-color)' }}>/</kbd> : Fokus langsung ke bilah pencarian dokumen</li>
                  <li><kbd style={{ background: 'var(--surface-container)', padding: '2px 6px', borderRadius: 4, border: '1px solid var(--border-color)' }}>Esc</kbd> : Menutup dialog pratinjau, modal, atau menu samping</li>
                </ul>
              </div>

              <div>
                <h4 style={{ fontSize: '.95rem', fontWeight: 700, color: 'var(--primary-color)', marginBottom: '.4rem' }}>
                  4. Kontak Bantuan IT & Dukungan Teknis
                </h4>
                <p style={{ color: 'var(--text-secondary)', fontSize: '.8125rem' }}>
                  Jika terjadi kendala sistem atau kegagalan penandatanganan kriptografis, hubungi Administrator Sistem VeriDoc di <code>admin@veridoc.ac.id</code> atau ext. IT 104.
                </p>
              </div>
            </div>
            <div className="modal-foot">
              <span className="spacer" />
              <button className="btn btn-secondary" onClick={() => setHelpModalOpen(false)}>
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============ TOAST STACK ============ */}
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
