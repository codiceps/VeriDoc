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
  if (diff < 3600) return `${Math.max(1, Math.round(diff / 60))} mnt lalu`;
  if (diff < 86400) return `${Math.round(diff / 3600)} jam lalu`;
  return `${Math.round(diff / 86400)} hari lalu`;
}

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

const REJECT_REASONS = [
  'KRS belum valid / belum disetujui DPA',
  'IPK tidak sesuai dengan transkrip nilai resmi',
  'Masa berlaku KTM telah berakhir',
  'Keperluan permohonan kurang spesifik / tidak lengkap',
  'Lampiran berkas tidak terbaca atau buram',
  'Format dokumen pengajuan tidak sesuai ketentuan fakultas'
];

export default function DashboardKaprodi() {
  const { user, logout } = useAuth();
  const { notifications, unreadCount, markAsRead, markAllAsRead, clearNotifications, lastUpdate } = useNotifications();

  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // UI state
  const [filter, setFilter] = useState('all'); // all, pending, signed, returned
  const [typeFilter, setTypeFilter] = useState('all'); // all, surat_aktif_kuliah, skl
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('newest'); // newest, oldest, deadline, name
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem('veridoc-theme') || 'light');

  // Modal Detail & Sign
  const [selectedApp, setSelectedApp] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState('preview'); // preview | timeline
  const [appTimeline, setAppTimeline] = useState([]);
  const [loadingTimeline, setLoadingTimeline] = useState(false);
  const [isPadSigned, setIsPadSigned] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [showRejectInput, setShowRejectInput] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  // Sub-Modals
  const [isStudentModalOpen, setIsStudentModalOpen] = useState(false);
  const [studentsList, setStudentsList] = useState([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [studentSearch, setStudentSearch] = useState('');

  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);

  const [isCertModalOpen, setIsCertModalOpen] = useState(false);
  const [certData, setCertData] = useState(null);
  const [loadingCert, setLoadingCert] = useState(false);

  const [isHelpModalOpen, setIsHelpModalOpen] = useState(false);

  // Bulk Modals
  const [isConfirmBulkSignOpen, setIsConfirmBulkSignOpen] = useState(false);
  const [isConfirmBulkReturnOpen, setIsConfirmBulkReturnOpen] = useState(false);
  const [bulkReturnReason, setBulkReturnReason] = useState('');
  const [isConfirmSignAllOpen, setIsConfirmSignAllOpen] = useState(false);

  // Toasts & Refs
  const [toasts, setToasts] = useState([]);
  const searchInputRef = useRef(null);
  const notifRef = useRef(null);

  // Theme Sync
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

  // Close notif popover on click outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    if (notifOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [notifOpen]);

  // Keyboard shortcut '/' to search & Escape
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (isModalOpen) closeModal();
        if (isStudentModalOpen) setIsStudentModalOpen(false);
        if (isTemplateModalOpen) setIsTemplateModalOpen(false);
        if (isCertModalOpen) setIsCertModalOpen(false);
        if (isHelpModalOpen) setIsHelpModalOpen(false);
        if (isConfirmBulkSignOpen) setIsConfirmBulkSignOpen(false);
        if (isConfirmBulkReturnOpen) setIsConfirmBulkReturnOpen(false);
        if (isConfirmSignAllOpen) setIsConfirmSignAllOpen(false);
        if (sidebarOpen) setSidebarOpen(false);
        if (notifOpen) setNotifOpen(false);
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
    isStudentModalOpen,
    isTemplateModalOpen,
    isCertModalOpen,
    isHelpModalOpen,
    isConfirmBulkSignOpen,
    isConfirmBulkReturnOpen,
    isConfirmSignAllOpen,
    sidebarOpen,
    notifOpen,
  ]);

  // Fetch applications
  useEffect(() => {
    fetchApplications();
  }, [lastUpdate]);

  const fetchApplications = async (showToast = false) => {
    try {
      setLoading(true);
      setError('');
      const res = await api.get('/kaprodi/applications?status=all');
      const docs = res.data?.data?.documents || [];
      setApplications(docs);
      if (showToast) {
        addToast('Antrean permohonan berhasil dimuat ulang.', 'success');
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

  // Open Detail Modal
  const openDetail = async (id) => {
    const app = applications.find((a) => a.id === id);
    if (!app) return;
    setSelectedApp(app);
    setModalTab('preview');
    setIsPadSigned(app.status === 'SELESAI');
    setRejectReason(app.rejection_reason || '');
    setShowRejectInput(false);
    setIsModalOpen(true);

    // Fetch audit timeline
    try {
      setLoadingTimeline(true);
      const res = await api.get(`/kaprodi/applications/${id}`);
      if (res.data?.data?.timeline) {
        setAppTimeline(res.data.data.timeline);
      } else {
        setAppTimeline([]);
      }
    } catch {
      setAppTimeline([]);
    } finally {
      setLoadingTimeline(false);
    }
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setSelectedApp(null);
    setIsPadSigned(false);
    setRejectReason('');
    setShowRejectInput(false);
    setAppTimeline([]);
  };

  // Student directory
  const handleOpenStudents = async () => {
    setIsStudentModalOpen(true);
    setSidebarOpen(false);
    try {
      setLoadingStudents(true);
      const res = await api.get('/kaprodi/students');
      setStudentsList(res.data?.data?.students || []);
    } catch {
      addToast('Gagal memuat data direktori mahasiswa.', 'danger');
    } finally {
      setLoadingStudents(false);
    }
  };

  // Certificate info modal
  const handleOpenCert = async () => {
    setIsCertModalOpen(true);
    setSidebarOpen(false);
    try {
      setLoadingCert(true);
      const res = await api.get('/kaprodi/certificate');
      setCertData(res.data?.data?.certificate || null);
    } catch {
      addToast('Gagal memuat informasi sertifikat digital.', 'danger');
    } finally {
      setLoadingCert(false);
    }
  };

  // Single Sign
  const handleSign = async () => {
    if (!selectedApp) return;
    if (!isPadSigned) {
      addToast('Silakan aktifkan tanda tangan digital terlebih dahulu.', 'warning');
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

  // Single Return / Reject
  const handleReturn = async () => {
    if (!selectedApp) return;
    if (!showRejectInput) {
      setShowRejectInput(true);
      return;
    }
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

  // Bulk Sign execution
  const executeBulkSign = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;

    try {
      setActionLoading(true);
      const res = await api.post('/kaprodi/bulk-approve', { ids });
      const count = res.data?.data?.processedCount ?? ids.length;
      addToast(`${count} dokumen berhasil ditandatangani secara digital.`, 'success');
      setSelectedIds(new Set());
      setIsConfirmBulkSignOpen(false);
      fetchApplications();
    } catch {
      // Fallback sequential
      let successCount = 0;
      for (const id of ids) {
        try {
          await api.post(`/kaprodi/applications/${id}/approve`);
          successCount++;
        } catch {}
      }
      addToast(`${successCount} dokumen berhasil ditandatangani secara digital.`, 'success');
      setSelectedIds(new Set());
      setIsConfirmBulkSignOpen(false);
      fetchApplications();
    } finally {
      setActionLoading(false);
    }
  };

  // Bulk Return execution
  const executeBulkReturn = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    if (!bulkReturnReason.trim()) {
      addToast('Alasan pengembalian wajib diisi!', 'danger');
      return;
    }

    try {
      setActionLoading(true);
      const res = await api.post('/kaprodi/bulk-reject', {
        ids,
        reason: bulkReturnReason.trim(),
      });
      const count = res.data?.data?.processedCount ?? ids.length;
      addToast(`${count} dokumen berhasil dikembalikan untuk revisi.`, 'warning');
      setSelectedIds(new Set());
      setBulkReturnReason('');
      setIsConfirmBulkReturnOpen(false);
      fetchApplications();
    } catch {
      // Fallback sequential
      let successCount = 0;
      for (const id of ids) {
        try {
          await api.post(`/kaprodi/applications/${id}/reject`, { reason: bulkReturnReason.trim() });
          successCount++;
        } catch {}
      }
      addToast(`${successCount} dokumen berhasil dikembalikan untuk revisi.`, 'warning');
      setSelectedIds(new Set());
      setBulkReturnReason('');
      setIsConfirmBulkReturnOpen(false);
      fetchApplications();
    } finally {
      setActionLoading(false);
    }
  };

  // Sign all pending execution
  const executeSignAllPending = async () => {
    const pendingIds = applications.filter((a) => a.status === 'PENDING_TTD').map((a) => a.id);
    if (pendingIds.length === 0) {
      addToast('Tidak ada dokumen yang menunggu tanda tangan.', 'info');
      setIsConfirmSignAllOpen(false);
      return;
    }

    try {
      setActionLoading(true);
      const res = await api.post('/kaprodi/bulk-approve', { ids: pendingIds });
      const count = res.data?.data?.processedCount ?? pendingIds.length;
      addToast(`${count} permohonan berhasil ditandatangani secara digital.`, 'success');
      setIsConfirmSignAllOpen(false);
      fetchApplications();
    } catch {
      let successCount = 0;
      for (const id of pendingIds) {
        try {
          await api.post(`/kaprodi/applications/${id}/approve`);
          successCount++;
        } catch {}
      }
      addToast(`${successCount} permohonan berhasil ditandatangani secara digital.`, 'success');
      setIsConfirmSignAllOpen(false);
      fetchApplications();
    } finally {
      setActionLoading(false);
    }
  };

  // Open uploaded attachment
  const handleOpenFile = async (appId, file) => {
    try {
      const filename = file.path.replace('uploads/', '').replace('uploads\\\\', '');
      const res = await api.get(`/applications/${appId}/files/${filename}`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: res.headers['content-type'] || 'application/pdf' }));
      window.open(url, '_blank');
    } catch {
      addToast('Gagal memuat file lampiran berkas.', 'danger');
    }
  };

  // Download signed official PDF
  const handleDownloadPDF = async (appId) => {
    try {
      const res = await api.get(`/applications/${appId}/download`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `dokumen_sah_${appId.slice(0, 8)}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      addToast('Dokumen PDF resmi berhasil diunduh.', 'success');
    } catch {
      addToast('Gagal mengunduh berkas PDF dokumen resmi.', 'danger');
    }
  };

  // Export CSV
  const handleExportCSV = () => {
    if (filteredList.length === 0) {
      addToast('Tidak ada data dokumen untuk diekspor.', 'warning');
      return;
    }

    const headers = [
      'ID Permohonan',
      'Nama Mahasiswa',
      'Email',
      'NIM',
      'Program Studi',
      'Jenis Surat',
      'Status',
      'Tanggal Diajukan',
      'Tenggat Waktu',
      'Alasan Penolakan',
    ];

    const escapeCsv = (str) => {
      const val = str == null ? '' : String(str);
      if (val.includes(',') || val.includes('"') || val.includes('\n')) {
        return `"${val.replace(/"/g, '""')}"`;
      }
      return val;
    };

    const rows = filteredList.map((app) => [
      escapeCsv(app.id),
      escapeCsv(app.user?.name || '-'),
      escapeCsv(app.user?.email || '-'),
      escapeCsv(app.data_fields?.nim || '-'),
      escapeCsv(app.data_fields?.program_studi || app.data_fields?.prodi || '-'),
      escapeCsv(formatJenisSurat(app.jenis_surat)),
      escapeCsv(app.status),
      escapeCsv(fmtDate(app.created_at)),
      escapeCsv(fmtDate(getDeadline(app.created_at))),
      escapeCsv(app.rejection_reason || '-'),
    ]);

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `veridoc-laporan-kaprodi-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    addToast('Laporan CSV berhasil diunduh.', 'success');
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

    // Tab filter
    if (filter === 'pending') {
      list = list.filter((a) => a.status === 'PENDING_TTD');
    } else if (filter === 'signed') {
      list = list.filter((a) => a.status === 'SELESAI');
    } else if (filter === 'returned') {
      list = list.filter((a) => a.status === 'DITOLAK');
    }

    // Type filter
    if (typeFilter !== 'all') {
      list = list.filter((a) => a.jenis_surat === typeFilter);
    }

    // Search query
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
        list.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    }

    return list;
  }, [applications, filter, typeFilter, searchQuery, sortBy]);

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

  // Filtered students for student directory modal
  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return studentsList;
    return studentsList.filter(
      (s) =>
        (s.name || '').toLowerCase().includes(q) ||
        (s.email || '').toLowerCase().includes(q) ||
        (s.nim || '').toLowerCase().includes(q) ||
        (s.prodi || '').toLowerCase().includes(q)
    );
  }, [studentsList, studentSearch]);

  return (
    <div className="kaprodi-app">
      {/* ============ SIDEBAR ============ */}
      <aside className={`kaprodi-sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="brand">
          <div>
            <div className="brand-name">VeriDoc</div>
            <div className="brand-sub">Panel Kaprodi</div>
          </div>
        </div>

        <nav className="nav">
          <div className="nav-section">
            <div className="nav-title">Menu Utama</div>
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
              Semua Permohonan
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
              Perlu Tanda Tangan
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
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22 4 12 14.01 9 11.01" />
              </svg>
              Riwayat Selesai
            </button>
            <button
              className={`nav-item ${filter === 'returned' ? 'active' : ''}`}
              onClick={() => {
                setFilter('returned');
                setSidebarOpen(false);
              }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 3v5h5" />
                <path d="M3.05 13A9 9 0 1 0 6 5.3L3 8" />
              </svg>
              Riwayat Dikembalikan
              {counts.returned > 0 && (
                <span className="nav-badge" style={{ background: 'var(--warning-color)' }}>
                  {counts.returned}
                </span>
              )}
            </button>
          </div>

          <div className="nav-section">
            <div className="nav-title">Manajemen Akademik</div>
            <button className="nav-item" onClick={handleOpenStudents}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
              Direktori Mahasiswa
            </button>
            <button
              className="nav-item"
              onClick={() => {
                setIsTemplateModalOpen(true);
                setSidebarOpen(false);
              }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <path d="M14 2v6h6" />
                <line x1="16" y1="13" x2="8" y2="13" />
                <line x1="16" y1="17" x2="8" y2="17" />
              </svg>
              Katalog Template Surat
            </button>
            <button className="nav-item" onClick={handleOpenCert}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
              Sertifikat Digital (X.509)
            </button>
          </div>

          <div className="nav-section">
            <div className="nav-title">Bantuan & Regulasi</div>
            <button
              className="nav-item"
              onClick={() => {
                setIsHelpModalOpen(true);
                setSidebarOpen(false);
              }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
                <line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
              Panduan Kaprodi
            </button>
          </div>
        </nav>

        <div className="sidebar-foot">
          <button className="user-chip" onClick={handleLogout} title="Klik untuk keluar dari sistem">
            <div className="avatar" style={{ background: 'linear-gradient(135deg,#7C3AED,#22D3EE)' }}>
              {initials(user?.name || 'Kaprodi')}
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="user-chip-name">{user?.name || 'Kaprodi Test'}</div>
              <div className="user-chip-role">Ketua Program Studi · Keluar</div>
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

      {/* ============ MAIN CONTENT AREA ============ */}
      <div className="kaprodi-main">
        {/* Topbar */}
        <header className="kaprodi-topbar">
          <button className="icon-btn hamburger" onClick={() => setSidebarOpen(true)} aria-label="Buka navigasi">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          </button>

          {/* Search bar */}
          <div className="search-wrap">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <circle cx="11" cy="11" r="7" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              ref={searchInputRef}
              type="text"
              className="search-input"
              placeholder="Cari nama mahasiswa, NIM, prodi, atau jenis surat…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Cari dokumen"
            />
            {searchQuery && (
              <button
                className="search-clear-btn"
                onClick={() => setSearchQuery('')}
                title="Hapus pencarian"
                aria-label="Hapus kata kunci pencarian"
              >
                ✕
              </button>
            )}
            <span className="kbd">/</span>
          </div>

          {/* Filter dropdown by document type */}
          <select
            className="type-filter-select"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            aria-label="Filter berdasarkan jenis surat"
          >
            <option value="all">Semua Jenis Surat</option>
            <option value="surat_aktif_kuliah">Surat Aktif Kuliah</option>
            <option value="skl">Surat Keterangan Lulus (SKL)</option>
          </select>

          <div className="topbar-spacer" />

          {/* Theme Toggle */}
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

          {/* Interactive Notification Bell Popover (gaya Dashboard Mahasiswa) */}
          <div className="kaprodi-notif-wrap" ref={notifRef}>
            <button
              className="icon-btn"
              aria-label={`Notifikasi (${unreadCount} belum dibaca)`}
              onClick={() => setNotifOpen(!notifOpen)}
              title="Notifikasi"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
              {unreadCount > 0 ? (
                <span className="kaprodi-notif-badge">{unreadCount > 9 ? '9+' : unreadCount}</span>
              ) : null}
            </button>

            {notifOpen && (
              <div className="kaprodi-notif-popover">
                <div className="kaprodi-notif-head">
                  <div className="kaprodi-notif-title">
                    <span>Notifikasi</span>
                    {unreadCount > 0 && <span className="kaprodi-notif-pill">{unreadCount} baru</span>}
                  </div>
                  {unreadCount > 0 && (
                    <button type="button" className="kaprodi-notif-action" onClick={markAllAsRead}>
                      Tandai dibaca
                    </button>
                  )}
                </div>

                <div className="kaprodi-notif-list">
                  {notifications.length === 0 ? (
                    <div className="kaprodi-notif-empty">
                      <div className="kaprodi-notif-empty-icon">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                        </svg>
                      </div>
                      <div className="kaprodi-notif-empty-title">Belum ada notifikasi</div>
                      <div className="kaprodi-notif-empty-desc">
                        Pemberitahuan perubahan status permohonan surat akan muncul secara live di sini.
                      </div>
                    </div>
                  ) : (
                    notifications.map((n) => {
                      let iconCls = 'pending';
                      if (n.status === 'SELESAI') iconCls = 'completed';
                      else if (n.status === 'DITOLAK') iconCls = 'rejected';

                      return (
                        <button
                          key={n.id}
                          className={`kaprodi-notif-item ${!n.read ? 'unread' : ''}`}
                          onClick={() => {
                            markAsRead(n.id);
                            if (n.documentId) {
                              openDetail(n.documentId);
                              setNotifOpen(false);
                            }
                          }}
                        >
                          <div className={`kaprodi-notif-icon ${iconCls}`}>
                            {iconCls === 'completed' ? (
                              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ width: 16, height: 16 }}>
                                <polyline points="20 6 9 17 4 12" />
                              </svg>
                            ) : iconCls === 'rejected' ? (
                              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" style={{ width: 16, height: 16 }}>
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
                          <div className="kaprodi-notif-body">
                            <div className="kaprodi-notif-item-title">
                              <span>{n.title}</span>
                              {!n.read && <span className="unread-dot" />}
                            </div>
                            <div className="kaprodi-notif-item-msg">{n.message}</div>
                            <div className="kaprodi-notif-time">{relTime(n.timestamp)}</div>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>

                <div className="kaprodi-notif-footer">
                  <button
                    type="button"
                    className="kaprodi-notif-all"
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
                      className="kaprodi-notif-clear"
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

        {/* Content Body */}
        <main className="kaprodi-content">
          {/* Page Head */}
          <div className="page-head animate">
            <div>
              <h1 className="page-title">Penandatanganan Dokumen Digital</h1>
              <p className="page-sub">
                Program Studi Teknik Informatika · Masuk sebagai <strong>{user?.name || 'Kaprodi Test'}</strong> (Ketua Program Studi).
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
              <button className="btn btn-secondary" onClick={handleExportCSV}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="7 10 12 15 17 10" />
                  <line x1="12" y1="15" x2="12" y2="3" />
                </svg>
                Ekspor Laporan (CSV)
              </button>
              <button
                className="btn btn-primary"
                onClick={() => setIsConfirmSignAllOpen(true)}
                disabled={actionLoading || counts.pending === 0}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 20h9" />
                  <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                </svg>
                Tanda Tangani Semua ({counts.pending})
              </button>
            </div>
          </div>

          {/* Interactive Stat Cards: Clicking card sets filter! */}
          <div className="stat-grid animate" style={{ animationDelay: '.05s' }}>
            <div
              className={`stat-card clickable ${filter === 'pending' ? 'active' : ''}`}
              style={{ '--glow': 'rgba(183,126,26,.14)' }}
              onClick={() => setFilter('pending')}
              title="Klik untuk menyaring antrean yang menunggu tanda tangan"
            >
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
                  Perlu TTD Digital
                </span>
              </div>
            </div>

            <div
              className={`stat-card clickable ${filter === 'signed' ? 'active' : ''}`}
              style={{ '--glow': 'rgba(46,125,79,.14)' }}
              onClick={() => setFilter('signed')}
              title="Klik untuk menyaring dokumen yang telah selesai ditandatangani"
            >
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
                  Tervalidasi X.509
                </span>
              </div>
            </div>

            <div
              className={`stat-card clickable ${filter === 'returned' ? 'active' : ''}`}
              style={{ '--glow': 'rgba(183,126,26,.13)' }}
              onClick={() => setFilter('returned')}
              title="Klik untuk melihat dokumen yang dikembalikan untuk revisi"
            >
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
                <span className="trend down">Perlu Revisi Mahasiswa</span>
              </div>
            </div>

            <div
              className={`stat-card clickable ${filter === 'all' ? 'active' : ''}`}
              style={{ '--glow': 'rgba(26,86,219,.15)' }}
              onClick={() => setFilter('all')}
              title="Klik untuk melihat seluruh permohonan"
            >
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
                <span className="trend up">Semua Arsip</span>
              </div>
            </div>
          </div>

          {/* Main Table Panel */}
          <section className="panel animate" style={{ animationDelay: '.1s' }}>
            <div className="panel-head">
              <div className="panel-title">
                Daftar Permohonan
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
                    Menunggu TTD <span className="n">{counts.pending}</span>
                  </button>
                  <button
                    className={`seg-btn ${filter === 'signed' ? 'active' : ''}`}
                    onClick={() => setFilter('signed')}
                  >
                    Selesai <span className="n">{counts.signed}</span>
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
                  aria-label="Urutkan dokumen"
                >
                  <option value="newest">Terbaru</option>
                  <option value="oldest">Terlama</option>
                  <option value="deadline">Tenggat Terdekat</option>
                  <option value="name">Nama Mahasiswa (A–Z)</option>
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
                        aria-label="Pilih semua yang menunggu"
                      />
                    </th>
                    <th>Mahasiswa</th>
                    <th>Jenis Dokumen</th>
                    <th>Diajukan</th>
                    <th>Tenggat Layanan</th>
                    <th>Status</th>
                    <th className="col-action">Tindakan</th>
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
                    const prodi = app.data_fields?.program_studi || app.data_fields?.prodi || 'Teknik Informatika';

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
                            ID: {app.id.slice(0, 8)}…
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
                            {isPending ? 'Tinjau & TTD' : 'Lihat Detail'}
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
                <h4>Tidak ada permohonan ditemukan</h4>
                <p>Ubah kata kunci pencarian atau pilih filter status yang berbeda untuk menemukan dokumen.</p>
              </div>
            )}
          </section>
        </main>
      </div>

      {/* ============ FLOATING BULK BAR ============ */}
      <div className={`bulk-bar ${selectedIds.size > 0 ? 'show' : ''}`}>
        <span className="bulk-count">
          <strong>{selectedIds.size}</strong> dokumen dipilih
        </span>
        <span className="divider" />
        <div className="bulk-actions">
          <button
            className="btn btn-sm btn-sign"
            onClick={() => setIsConfirmBulkSignOpen(true)}
            disabled={actionLoading}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 20h9" />
              <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
            </svg>
            Tanda Tangani ({selectedIds.size})
          </button>
          <button
            className="btn btn-sm btn-return"
            onClick={() => setIsConfirmBulkReturnOpen(true)}
            disabled={actionLoading}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 3v5h5" />
              <path d="M3.05 13A9 9 0 1 0 6 5.3L3 8" />
            </svg>
            Kembalikan ({selectedIds.size})
          </button>
          <button className="btn btn-sm" onClick={() => setSelectedIds(new Set())}>
            Batal
          </button>
        </div>
      </div>

      {/* ============ MODAL TINJAU & PENANDATANGANAN ============ */}
      {isModalOpen && selectedApp && (
        <div className="modal-overlay show" onClick={(e) => e.target.classList.contains('modal-overlay') && closeModal()}>
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="modalTitle">
            {/* Modal Header */}
            <div className="modal-head">
              <div className="avatar" style={{ background: avatarColor(selectedApp.user?.name || '') }}>
                {initials(selectedApp.user?.name || '')}
              </div>
              <div style={{ minWidth: 0 }}>
                <h3 id="modalTitle">{selectedApp.user?.name || 'Mahasiswa'}</h3>
                <p id="modalSub">
                  {selectedApp.user?.email} · {selectedApp.data_fields?.nim || selectedApp.id.slice(0, 8)} · {formatJenisSurat(selectedApp.jenis_surat)}
                </p>
              </div>
              <button className="icon-btn" onClick={closeModal} aria-label="Tutup jendela" disabled={actionLoading}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            {/* Modal Tab Bar */}
            <div className="kaprodi-modal-tabs">
              <button
                className={`kaprodi-tab-btn ${modalTab === 'preview' ? 'active' : ''}`}
                onClick={() => setModalTab('preview')}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <path d="M14 2v6h6" />
                </svg>
                Pratinjau Surat & Berkas
              </button>
              <button
                className={`kaprodi-tab-btn ${modalTab === 'timeline' ? 'active' : ''}`}
                onClick={() => setModalTab('timeline')}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
                Riwayat & Log Audit ({appTimeline.length})
              </button>
            </div>

            {/* Modal Body */}
            {modalTab === 'preview' ? (
              <div className="modal-body">
                {/* Left Column: Realistic Letter Preview */}
                <div>
                  <div className="section-label">Pratinjau Surat Resmi</div>
                  <div className="kaprodi-letter-preview">
                    {/* Kop Surat Resmi */}
                    <div className="kaprodi-letter-kop">
                      <div className="kop-emblem">VD</div>
                      <div className="kaprodi-letter-kop-text">
                        <div className="dept">Kementerian Pendidikan, Kebudayaan, Riset, dan Teknologi</div>
                        <div className="univ">UNIVERSITAS VERIDOC INDONESIA</div>
                        <div className="fac">FAKULTAS ILMU KOMPUTER & TEKNOLOGI INFORMASI</div>
                        <div className="addr">Jl. Kampus Merdeka No. 101, Gedung Fakultas Lt. 2, Telp. (021) 7891234</div>
                      </div>
                    </div>

                    <div className="kaprodi-letter-heading">
                      <div className="kaprodi-letter-title">{formatJenisSurat(selectedApp.jenis_surat)}</div>
                      <div className="kaprodi-letter-nomor">
                        Nomor: {selectedApp.id.slice(0, 4)}/UN.VD/KM/{new Date(selectedApp.created_at).getFullYear()}
                      </div>
                    </div>

                    <div className="kaprodi-letter-body">
                      <p>
                        Ketua Program Studi {selectedApp.data_fields?.program_studi || selectedApp.data_fields?.prodi || 'Rekayasa Perangkat Lunak'} Universitas VeriDoc Indonesia menerangkan bahwa mahasiswa tersebut di bawah ini:
                      </p>

                      <table className="kaprodi-letter-table">
                        <tbody>
                          <tr>
                            <td className="lbl">Nama Lengkap</td>
                            <td className="sep">:</td>
                            <td className="val">{selectedApp.user?.name || '-'}</td>
                          </tr>
                          <tr>
                            <td className="lbl">Nomor Induk (NIM)</td>
                            <td className="sep">:</td>
                            <td className="val">{selectedApp.data_fields?.nim || '-'}</td>
                          </tr>
                          <tr>
                            <td className="lbl">Program Studi</td>
                            <td className="sep">:</td>
                            <td className="val">{selectedApp.data_fields?.program_studi || selectedApp.data_fields?.prodi || 'Teknik Informatika'}</td>
                          </tr>
                          {selectedApp.data_fields?.semester && (
                            <tr>
                              <td className="lbl">Semester</td>
                              <td className="sep">:</td>
                              <td className="val">{selectedApp.data_fields.semester}</td>
                            </tr>
                          )}
                          {selectedApp.data_fields?.tahun_akademik && (
                            <tr>
                              <td className="lbl">Tahun Akademik</td>
                              <td className="sep">:</td>
                              <td className="val">{selectedApp.data_fields.tahun_akademik}</td>
                            </tr>
                          )}
                          {selectedApp.data_fields?.keperluan && (
                            <tr>
                              <td className="lbl">Keperluan</td>
                              <td className="sep">:</td>
                              <td className="val">{selectedApp.data_fields.keperluan}</td>
                            </tr>
                          )}
                        </tbody>
                      </table>

                      <p>
                        {selectedApp.jenis_surat === 'surat_aktif_kuliah'
                          ? `Adalah benar mahasiswa yang bersangkutan tercatat aktif mengikuti kegiatan perkuliahan pada Program Studi ${selectedApp.data_fields?.program_studi || selectedApp.data_fields?.prodi || 'Rekayasa Perangkat Lunak'} pada semester berjalan, dan tidak sedang dikenakan sanksi akademis.`
                          : 'Adalah benar telah dinyatakan lulus yudisium dan telah menyelesaikan seluruh beban studi akademik sesuai ketentuan kurikulum yang berlaku.'}
                      </p>

                      <p style={{ marginTop: '.65rem' }}>
                        Demikian surat keterangan ini dibuat dengan sebenarnya untuk dapat dipergunakan sebagaimana mestinya.
                      </p>
                    </div>

                    {/* Official Signature Box */}
                    <div className="kaprodi-signature-box">
                      <div className="kaprodi-signature-card">
                        <div style={{ fontSize: '.75rem', color: '#475569' }}>
                          Jakarta, {fmtDate(selectedApp.updated_at || selectedApp.created_at).split(',')[0]}
                        </div>
                        <div style={{ fontSize: '.75rem', fontWeight: 700, marginTop: '.2rem' }}>
                          Ketua Program Studi,
                        </div>

                        {selectedApp.status === 'SELESAI' ? (
                          <div className="kaprodi-signature-badge">
                            <div style={{ fontWeight: 800, color: '#065f46' }}>TERVALIDASI DIGITAL</div>
                            <div style={{ fontSize: '.65rem', marginTop: '.2rem', fontFamily: 'monospace' }}>
                              SHA-256: {selectedApp.id.slice(0, 16)}…
                            </div>
                            <div style={{ fontSize: '.65rem', marginTop: '.15rem' }}>
                              Ditandatangani oleh {user?.name || 'Kaprodi'}
                            </div>
                          </div>
                        ) : (
                          <div style={{ height: 45, borderBottom: '1px dashed #94a3b8', margin: '.5rem 0' }} />
                        )}

                        <div style={{ fontSize: '.75rem', fontWeight: 700, marginTop: '.35rem' }}>
                          {user?.name || 'Dr. H. Kaprodi, M.Kom.'}
                        </div>
                        <div style={{ fontSize: '.68rem', color: '#64748b' }}>NIP. 19780512 200312 1 002</div>
                      </div>
                    </div>

                    {/* Watermark Stamp */}
                    {selectedApp.status === 'SELESAI' && (
                      <div className="kaprodi-letter-stamp-watermark signed">SAH · DITANDATANGANI</div>
                    )}
                    {selectedApp.status === 'DITOLAK' && (
                      <div className="kaprodi-letter-stamp-watermark rejected">DIKEMBALIKAN / REVISI</div>
                    )}
                    {selectedApp.status === 'PENDING_TTD' && (
                      <div className="kaprodi-letter-stamp-watermark">DRAFT · MENUNGGU TTD</div>
                    )}
                  </div>

                  {/* Direct PDF Download if already signed */}
                  {selectedApp.status === 'SELESAI' && (
                    <div style={{ marginTop: '.85rem' }}>
                      <button
                        type="button"
                        className="btn btn-primary"
                        style={{ width: '100%' }}
                        onClick={() => handleDownloadPDF(selectedApp.id)}
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                          <polyline points="7 10 12 15 17 10" />
                          <line x1="12" y1="15" x2="12" y2="3" />
                        </svg>
                        Unduh Dokumen Sah Digital (PDF)
                      </button>
                    </div>
                  )}

                  {/* Uploaded Attachments */}
                  {selectedApp.data_fields?.uploaded_files &&
                  Array.isArray(selectedApp.data_fields.uploaded_files) &&
                  selectedApp.data_fields.uploaded_files.length > 0 ? (
                    <div style={{ marginTop: '1.15rem' }}>
                      <div style={{ fontSize: '.75rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '.4rem' }}>
                        Berkas Syarat Pendukung Mahasiswa ({selectedApp.data_fields.uploaded_files.length})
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
                            </svg>
                            <span style={{ flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {file.originalName || `Lampiran ${idx + 1}`}
                            </span>
                            <span style={{ fontSize: '.7rem', color: 'var(--text-muted)' }}>Buka ↗</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>

                {/* Right Column: Metadata & Actions */}
                <div>
                  <div className="section-label">Informasi & Verifikasi BAAK</div>
                  <div className="info-list">
                    <div className="info-row">
                      <span className="k">ID Dokumen</span>
                      <span className="v">{selectedApp.id}</span>
                    </div>
                    <div className="info-row">
                      <span className="k">Jenis Dokumen</span>
                      <span className="v">{formatJenisSurat(selectedApp.jenis_surat)}</span>
                    </div>
                    <div className="info-row">
                      <span className="k">Waktu Diajukan</span>
                      <span className="v">{fmtDate(selectedApp.created_at)}</span>
                    </div>
                    <div className="info-row">
                      <span className="k">Batas Layanan</span>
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

                  {/* Verification Checklist */}
                  <div className="section-label" style={{ marginTop: '1.25rem' }}>
                    Standar Kelayakan TTD Digital
                  </div>
                  <div className="check-list">
                    <div className="check-item ok">
                      <span className="cbox">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      </span>
                      <span>Lolos verifikasi berkas akademik oleh BAAK</span>
                    </div>
                    <div className="check-item ok">
                      <span className="cbox">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      </span>
                      <span>Sertifikat digital Kaprodi (RSA-2048) dalam status AKTIF</span>
                    </div>
                    <div className="check-item ok">
                      <span className="cbox">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      </span>
                      <span>Tanda tangan digital RSA-2048 diverifikasi publik melalui QR Code</span>
                    </div>
                  </div>

                  {/* Signature Activation Pad */}
                  {selectedApp.status === 'PENDING_TTD' && (
                    <div style={{ marginTop: '1.25rem' }}>
                      <label className="field-label">Konfirmasi Tanda Tangan Digital</label>
                      <div
                        className={`sig-pad ${isPadSigned ? 'signed' : ''}`}
                        onClick={() => {
                          setIsPadSigned(!isPadSigned);
                          if (!isPadSigned) addToast('Tanda tangan digital siap diterapkan.', 'info');
                        }}
                        title="Klik untuk mengaktifkan kunci tanda tangan digital"
                      >
                        <div className="sig-hint">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M12 20h9" />
                            <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                          </svg>
                          Klik di sini untuk mengaktifkan tanda tangan digital
                        </div>
                        <div className="sig-done">{user?.name || 'Kaprodi Test'}</div>
                      </div>
                    </div>
                  )}

                  {/* Return / Reject Form */}
                  {selectedApp.status === 'PENDING_TTD' && showRejectInput && (
                    <div style={{ marginTop: '1.25rem' }}>
                      <label className="field-label" htmlFor="noteField">
                        Alasan Pengembalian Dokumen ke Mahasiswa <span style={{ color: 'var(--danger-color)' }}>*</span>
                      </label>

                      {/* Quick Chips */}
                      <div className="reject-template-chips">
                        {REJECT_REASONS.map((r, i) => (
                          <button
                            key={i}
                            type="button"
                            className="template-chip"
                            onClick={() => setRejectReason(r)}
                          >
                            + {r}
                          </button>
                        ))}
                      </div>

                      <textarea
                        id="noteField"
                        className="form-control"
                        rows="3"
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        placeholder="Tuliskan catatan alasan perbaikan untuk mahasiswa..."
                      />
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* Tab 2: Timeline & Audit Log */
              <div style={{ padding: '1.35rem', maxHeight: '65vh', overflowY: 'auto' }}>
                <div className="section-label">Jejak Rekam Audit & Riwayat Verifikasi</div>
                {loadingTimeline ? (
                  <p style={{ textAlign: 'center', padding: '2rem 0', color: 'var(--text-muted)' }}>
                    Memuat riwayat log audit...
                  </p>
                ) : appTimeline.length === 0 ? (
                  <p style={{ textAlign: 'center', padding: '2rem 0', color: 'var(--text-muted)' }}>
                    Belum ada riwayat aktivitas tercatat untuk dokumen ini.
                  </p>
                ) : (
                  <div className="kaprodi-timeline">
                    {appTimeline.map((log) => {
                      let title = log.action;
                      if (log.action === 'CREATE') title = 'Permohonan Diajukan oleh Mahasiswa';
                      else if (log.action === 'VERIFY_FORWARD') title = 'Diverifikasi Sah & Diteruskan oleh BAAK';
                      else if (log.action === 'VERIFY_REJECT') title = 'Ditolak / Dikembalikan oleh BAAK';
                      else if (log.action === 'SIGN_APPROVE') title = 'Disetujui & Ditandatangani Digital oleh Kaprodi';
                      else if (log.action === 'SIGN_REJECT') title = 'Dikembalikan untuk Revisi oleh Kaprodi';

                      return (
                        <div key={log.id} className="kaprodi-timeline-item">
                          <span className="kaprodi-timeline-dot" />
                          <div className="kaprodi-timeline-title">{title}</div>
                          <div className="kaprodi-timeline-meta">
                            Oleh: <strong>{log.actor?.name || log.user?.name || 'Sistem'}</strong> ({log.actor?.role || log.user?.role || 'Sistem'}) · {fmtDate(log.timestamp || log.created_at)} ({relTime(log.timestamp || log.created_at)})
                          </div>
                          {log.details?.reason && (
                            <div className="kaprodi-timeline-desc">
                              <strong>Catatan:</strong> {log.details.reason}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Modal Footer */}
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
                  ? 'Menunggu Tanda Tangan'
                  : selectedApp.status === 'DITOLAK'
                  ? 'Dikembalikan'
                  : 'Selesai & Sah'}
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
                    {showRejectInput ? 'Konfirmasi Tolak' : 'Tolak Permohonan'}
                  </button>
                  <button
                    className="btn btn-success"
                    onClick={handleSign}
                    disabled={actionLoading || !isPadSigned}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 20h9" />
                      <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                    </svg>
                    {actionLoading ? 'Menandatangani...' : 'Tanda Tangani Sekarang'}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ============ MODAL DIREKTORI MAHASISWA ============ */}
      {isStudentModalOpen && (
        <div className="modal-overlay show" onClick={(e) => e.target.classList.contains('modal-overlay') && setIsStudentModalOpen(false)}>
          <div className="modal kaprodi-submodal" role="dialog" aria-modal="true">
            <div className="modal-head">
              <div>
                <h3 style={{ margin: 0 }}>Direktori Mahasiswa</h3>
                <p style={{ margin: 0, fontSize: '.78rem', color: 'var(--text-muted)' }}>
                  Data mahasiswa dan riwayat pengajuan surat akademik
                </p>
              </div>
              <button className="icon-btn" onClick={() => setIsStudentModalOpen(false)}>
                ✕
              </button>
            </div>

            <div style={{ padding: '1rem 1.35rem 0' }}>
              <input
                type="text"
                className="search-input"
                placeholder="Cari berdasarkan nama, NIM, atau program studi..."
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                style={{ width: '100%' }}
              />
            </div>

            <div style={{ padding: '1.25rem 1.35rem', maxHeight: '60vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '.75rem' }}>
              {loadingStudents ? (
                <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem 0' }}>Memuat data mahasiswa...</p>
              ) : filteredStudents.length === 0 ? (
                <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem 0' }}>Tidak ada mahasiswa yang cocok.</p>
              ) : (
                filteredStudents.map((st) => (
                  <div key={st.id} className="kaprodi-student-card">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '.85rem' }}>
                      <div className="avatar" style={{ background: avatarColor(st.name) }}>
                        {initials(st.name)}
                      </div>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '.9rem' }}>{st.name}</div>
                        <div style={{ fontSize: '.75rem', color: 'var(--text-muted)' }}>
                          {st.nim} · {st.prodi} · {st.email}
                        </div>
                      </div>
                    </div>
                    <div style={{ textAlign: 'right', display: 'flex', gap: '.5rem', alignItems: 'center' }}>
                      <span className="badge badge-warning" title="Menunggu TTD">{st.pendingCount || 0} Antre</span>
                      <span className="badge badge-success" title="Selesai">{st.signedCount || 0} Selesai</span>
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          setSearchQuery(st.name);
                          setIsStudentModalOpen(false);
                        }}
                      >
                        Lihat Surat
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="modal-foot">
              <span style={{ fontSize: '.8rem', color: 'var(--text-muted)' }}>
                Total: {filteredStudents.length} Mahasiswa
              </span>
              <span className="spacer" />
              <button className="btn btn-secondary" onClick={() => setIsStudentModalOpen(false)}>
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============ MODAL KATALOG TEMPLATE SURAT ============ */}
      {isTemplateModalOpen && (
        <div className="modal-overlay show" onClick={(e) => e.target.classList.contains('modal-overlay') && setIsTemplateModalOpen(false)}>
          <div className="modal kaprodi-submodal" role="dialog" aria-modal="true">
            <div className="modal-head">
              <div>
                <h3 style={{ margin: 0 }}>Katalog Template Surat Resmi</h3>
                <p style={{ margin: 0, fontSize: '.78rem', color: 'var(--text-muted)' }}>
                  Spesifikasi dokumen resmi yang ditandatangani secara digital oleh Kaprodi
                </p>
              </div>
              <button className="icon-btn" onClick={() => setIsTemplateModalOpen(false)}>
                ✕
              </button>
            </div>

            <div style={{ padding: '1.25rem 1.35rem', maxHeight: '65vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div className="kaprodi-type-card">
                <span className="kaprodi-type-badge">Template 01</span>
                <h4 style={{ margin: '0 0 .4rem' }}>Surat Keterangan Aktif Kuliah</h4>
                <p style={{ fontSize: '.82rem', color: 'var(--text-secondary)', margin: 0 }}>
                  Diterbitkan untuk mahasiswa yang memerlukan bukti status kemahasiswaan aktif untuk beasiswa, tunjangan gaji orang tua (PNS/TNI/Polri/Swasta), BPJS Kesehatan, dan visa pendidikan.
                </p>
                <div style={{ marginTop: '.75rem', fontSize: '.78rem', color: 'var(--text-muted)' }}>
                  <strong>Syarat Lampiran:</strong> KRS Semester Berjalan, Bukti Pembayaran UKT, dan Kartu Tanda Mahasiswa (KTM).
                </div>
              </div>

              <div className="kaprodi-type-card">
                <span className="kaprodi-type-badge">Template 02</span>
                <h4 style={{ margin: '0 0 .4rem' }}>Surat Keterangan Lulus (SKL)</h4>
                <p style={{ fontSize: '.82rem', color: 'var(--text-secondary)', margin: 0 }}>
                  Surat keterangan sementara bagi lulusan yang telah menyelesaikan sidang skripsi/yudisium sambil menunggu ijazah asli diterbitkan. Memiliki kekuatan hukum formal yang sama dengan ijazah untuk melamar pekerjaan atau studi lanjut.
                </p>
                <div style={{ marginTop: '.75rem', fontSize: '.78rem', color: 'var(--text-muted)' }}>
                  <strong>Syarat Lampiran:</strong> Berita Acara Yudisium, Transkrip Akademik Sementara, dan Surat Bebas Tanggungan Perpustakaan.
                </div>
              </div>

              <div style={{ background: 'var(--surface-container)', padding: '1rem', borderRadius: 12 }}>
                <h5 style={{ margin: '0 0 .3rem', fontSize: '.84rem' }}>Ketentuan Tanda Tangan Elektronik</h5>
                <p style={{ fontSize: '.78rem', color: 'var(--text-secondary)', margin: 0 }}>
                  Sesuai Peraturan Pemerintah No. 71 Tahun 2019 dan UU ITE No. 11 Tahun 2008 Pasal 11, tanda tangan digital tersertifikasi yang dibubuhkan pada dokumen ini menjamin keaslian identitas penandatangan (authenticity) dan keutuhan isi dokumen (integrity).
                </p>
              </div>
            </div>

            <div className="modal-foot">
              <span className="spacer" />
              <button className="btn btn-secondary" onClick={() => setIsTemplateModalOpen(false)}>
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============ MODAL SERTIFIKAT DIGITAL X.509 ============ */}
      {isCertModalOpen && (
        <div className="modal-overlay show" onClick={(e) => e.target.classList.contains('modal-overlay') && setIsCertModalOpen(false)}>
          <div className="modal kaprodi-submodal" role="dialog" aria-modal="true">
            <div className="modal-head">
              <div>
                <h3 style={{ margin: 0 }}>Sertifikat Digital (X.509)</h3>
                <p style={{ margin: 0, fontSize: '.78rem', color: 'var(--text-muted)' }}>
                  Kunci kriptografi tanda tangan digital resmi Ketua Program Studi
                </p>
              </div>
              <button className="icon-btn" onClick={() => setIsCertModalOpen(false)}>
                ✕
              </button>
            </div>

            <div style={{ padding: '1.25rem 1.35rem', maxHeight: '65vh', overflowY: 'auto' }}>
              {loadingCert ? (
                <p style={{ textAlign: 'center', padding: '2rem 0', color: 'var(--text-muted)' }}>Memuat data sertifikat...</p>
              ) : (
                <div className="cert-container">
                  <div className="cert-header">
                    <div className="cert-shield-icon">
                      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                        <path d="m9 12 2 2 4-4" />
                      </svg>
                    </div>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '.5rem' }}>
                        <span style={{ fontWeight: 800, fontSize: '1rem' }}>
                          {certData?.common_name || user?.name || 'Kaprodi Test'}
                        </span>
                        <span className="cert-badge-active">
                          <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'currentColor' }} />
                          {certData?.status || 'AKTIF'}
                        </span>
                      </div>
                      <div style={{ fontSize: '.75rem', color: 'var(--text-muted)', marginTop: '.15rem' }}>
                        Penerbit: {certData?.root_ca?.common_name || 'VeriDoc Root CA Authority'} · {certData?.root_ca?.organization || 'Universitas VeriDoc'}
                      </div>
                    </div>
                  </div>

                  <div className="cert-meta-grid">
                    <div className="cert-meta-box">
                      <div className="cert-meta-lbl">Nomor Seri Sertifikat</div>
                      <div className="cert-meta-val" style={{ fontFamily: 'monospace' }}>
                        {certData?.serial_number || '31fcd84f33864bc578ef810301192271'}
                      </div>
                    </div>
                    <div className="cert-meta-box">
                      <div className="cert-meta-lbl">Algoritma Kriptografi</div>
                      <div className="cert-meta-val">RSA 2048-bit with SHA-256</div>
                    </div>
                    <div className="cert-meta-box">
                      <div className="cert-meta-lbl">Berlaku Sejak</div>
                      <div className="cert-meta-val">{fmtDate(certData?.issued_at || certData?.created_at || new Date().toISOString())}</div>
                    </div>
                    <div className="cert-meta-box">
                      <div className="cert-meta-lbl">Berlaku Hingga</div>
                      <div className="cert-meta-val">{fmtDate(certData?.expires_at || new Date(Date.now() + 31536000000).toISOString())}</div>
                    </div>
                  </div>

                  <div style={{ marginTop: '1rem', background: 'var(--surface-container)', padding: '.85rem 1rem', borderRadius: 10, fontSize: '.78rem', color: 'var(--text-secondary)' }}>
                    <strong>Integritas Kriptografi:</strong> Setiap kali Anda menyetujui dokumen, sistem melakukan hash cryptographic SHA-256 pada isi dokumen dan menandatanganinya menggunakan private key yang terenkripsi. Dokumen yang telah ditandatangani dijamin tidak dapat dimanipulasi tanpa merusak validitas verifikasi.
                  </div>
                </div>
              )}
            </div>

            <div className="modal-foot">
              <span className="spacer" />
              <button className="btn btn-secondary" onClick={() => setIsCertModalOpen(false)}>
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============ MODAL PANDUAN KAPRODI ============ */}
      {isHelpModalOpen && (
        <div className="modal-overlay show" onClick={(e) => e.target.classList.contains('modal-overlay') && setIsHelpModalOpen(false)}>
          <div className="modal kaprodi-submodal" role="dialog" aria-modal="true">
            <div className="modal-head">
              <div>
                <h3 style={{ margin: 0 }}>Panduan & Bantuan Kaprodi</h3>
                <p style={{ margin: 0, fontSize: '.78rem', color: 'var(--text-muted)' }}>
                  Tata cara penandatanganan dan manajemen permohonan surat akademik
                </p>
              </div>
              <button className="icon-btn" onClick={() => setIsHelpModalOpen(false)}>
                ✕
              </button>
            </div>

            <div style={{ padding: '1.25rem 1.35rem', maxHeight: '65vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ display: 'flex', gap: '.85rem' }}>
                <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'var(--primary-color)', color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 800, flexShrink: 0, fontSize: '.8rem' }}>1</div>
                <div>
                  <h4 style={{ margin: '0 0 .2rem', fontSize: '.9rem' }}>Meninjau Permohonan Dokumen</h4>
                  <p style={{ margin: 0, fontSize: '.8rem', color: 'var(--text-secondary)' }}>
                    Klik tombol <strong>Tinjau & TTD</strong> pada baris tabel permohonan. Periksa kesesuaian data mahasiswa, jenis surat, serta berkas lampiran pendukung yang telah diverifikasi terlebih dahulu oleh petugas BAAK.
                  </p>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '.85rem' }}>
                <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'var(--primary-color)', color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 800, flexShrink: 0, fontSize: '.8rem' }}>2</div>
                <div>
                  <h4 style={{ margin: '0 0 .2rem', fontSize: '.9rem' }}>Membubuhkan Tanda Tangan Digital</h4>
                  <p style={{ margin: 0, fontSize: '.8rem', color: 'var(--text-secondary)' }}>
                    Aktifkan area <em>Konfirmasi Tanda Tangan Digital</em> hingga berstatus hijau, kemudian tekan <strong>Tanda Tangani Sekarang</strong>. Dokumen secara otomatis diberi segel kriptografi X.509 dan status berubah menjadi Selesai.
                  </p>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '.85rem' }}>
                <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'var(--primary-color)', color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 800, flexShrink: 0, fontSize: '.8rem' }}>3</div>
                <div>
                  <h4 style={{ margin: '0 0 .2rem', fontSize: '.9rem' }}>Mengembalikan untuk Revisi</h4>
                  <p style={{ margin: 0, fontSize: '.8rem', color: 'var(--text-secondary)' }}>
                    Jika terdapat ketidaksesuaian data akademik, tekan tombol <strong>Kembalikan untuk Revisi</strong>, pilih salah satu template alasan atau tuliskan catatan perbaikan, lalu kirim ke mahasiswa.
                  </p>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '.85rem' }}>
                <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'var(--primary-color)', color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 800, flexShrink: 0, fontSize: '.8rem' }}>4</div>
                <div>
                  <h4 style={{ margin: '0 0 .2rem', fontSize: '.9rem' }}>Penandatanganan Massal</h4>
                  <p style={{ margin: 0, fontSize: '.8rem', color: 'var(--text-secondary)' }}>
                    Anda dapat mencentang beberapa permohonan sekaligus dan menekan tombol <strong>Tanda Tangani</strong> pada bilah aksi mengambang di bawah layar, atau menekan <strong>Tanda Tangani Semua</strong> di pojok kanan atas.
                  </p>
                </div>
              </div>
            </div>

            <div className="modal-foot">
              <span className="spacer" />
              <button className="btn btn-secondary" onClick={() => setIsHelpModalOpen(false)}>
                Mengerti
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============ MODAL KONFIRMASI TANDA TANGAN MASSAL ============ */}
      {isConfirmBulkSignOpen && (
        <div className="modal-overlay show" onClick={(e) => e.target.classList.contains('modal-overlay') && setIsConfirmBulkSignOpen(false)}>
          <div className="modal" style={{ maxWidth: 480 }}>
            <div className="modal-head">
              <h3>Konfirmasi Tanda Tangan Massal</h3>
              <button className="icon-btn" onClick={() => setIsConfirmBulkSignOpen(false)}>✕</button>
            </div>
            <div style={{ padding: '1.35rem' }}>
              <p style={{ fontSize: '.875rem', margin: 0 }}>
                Anda akan menandatangani secara digital sebanyak <strong>{selectedIds.size} dokumen</strong> secara bersamaan menggunakan sertifikat X.509 Anda.
              </p>
              <div style={{ marginTop: '.85rem', background: 'var(--surface-container)', padding: '.75rem', borderRadius: 8, fontSize: '.78rem', color: 'var(--text-secondary)' }}>
                Tindakan ini sah secara hukum dan notifikasi penyelesaian akan otomatis dikirimkan ke masing-masing mahasiswa.
              </div>
            </div>
            <div className="modal-foot">
              <button className="btn btn-secondary" onClick={() => setIsConfirmBulkSignOpen(false)} disabled={actionLoading}>
                Batal
              </button>
              <button className="btn btn-success" onClick={executeBulkSign} disabled={actionLoading}>
                {actionLoading ? 'Memproses...' : `Ya, Tanda Tangani (${selectedIds.size})`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============ MODAL KONFIRMASI PENGEMBALIAN MASSAL ============ */}
      {isConfirmBulkReturnOpen && (
        <div className="modal-overlay show" onClick={(e) => e.target.classList.contains('modal-overlay') && setIsConfirmBulkReturnOpen(false)}>
          <div className="modal" style={{ maxWidth: 520 }}>
            <div className="modal-head">
              <h3>Kembalikan {selectedIds.size} Dokumen</h3>
              <button className="icon-btn" onClick={() => setIsConfirmBulkReturnOpen(false)}>✕</button>
            </div>
            <div style={{ padding: '1.35rem' }}>
              <label className="field-label" htmlFor="bulkReturnNote">
                Alasan Pengembalian Massal <span style={{ color: 'var(--danger-color)' }}>*</span>
              </label>

              {/* Quick Chips */}
              <div className="reject-template-chips">
                {REJECT_REASONS.map((r, i) => (
                  <button
                    key={i}
                    type="button"
                    className="template-chip"
                    onClick={() => setBulkReturnReason(r)}
                  >
                    + {r}
                  </button>
                ))}
              </div>

              <textarea
                id="bulkReturnNote"
                className="form-control"
                rows="3"
                value={bulkReturnReason}
                onChange={(e) => setBulkReturnReason(e.target.value)}
                placeholder="Masukkan catatan alasan perbaikan untuk permohonan yang dipilih..."
              />
            </div>
            <div className="modal-foot">
              <button className="btn btn-secondary" onClick={() => setIsConfirmBulkReturnOpen(false)} disabled={actionLoading}>
                Batal
              </button>
              <button className="btn btn-danger" onClick={executeBulkReturn} disabled={actionLoading || !bulkReturnReason.trim()}>
                {actionLoading ? 'Memproses...' : 'Kembalikan Semua Pilihan'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============ MODAL KONFIRMASI TANDA TANGAN SEMUA ANTREAN ============ */}
      {isConfirmSignAllOpen && (
        <div className="modal-overlay show" onClick={(e) => e.target.classList.contains('modal-overlay') && setIsConfirmSignAllOpen(false)}>
          <div className="modal" style={{ maxWidth: 480 }}>
            <div className="modal-head">
              <h3>Tanda Tangani Seluruh Antrean</h3>
              <button className="icon-btn" onClick={() => setIsConfirmSignAllOpen(false)}>✕</button>
            </div>
            <div style={{ padding: '1.35rem' }}>
              <p style={{ fontSize: '.875rem', margin: 0 }}>
                Apakah Anda yakin ingin menandatangani semua <strong>{counts.pending} dokumen</strong> yang saat ini sedang menunggu tanda tangan?
              </p>
              <div style={{ marginTop: '.85rem', background: 'var(--surface-container)', padding: '.75rem', borderRadius: 8, fontSize: '.78rem', color: 'var(--text-secondary)' }}>
                Sertifikat digital X.509 Anda akan diterapkan ke seluruh dokumen secara otomatis.
              </div>
            </div>
            <div className="modal-foot">
              <button className="btn btn-secondary" onClick={() => setIsConfirmSignAllOpen(false)} disabled={actionLoading}>
                Batal
              </button>
              <button className="btn btn-success" onClick={executeSignAllPending} disabled={actionLoading}>
                {actionLoading ? 'Memproses...' : `Ya, Tanda Tangani Semua (${counts.pending})`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============ TOAST NOTIFICATIONS STACK ============ */}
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
