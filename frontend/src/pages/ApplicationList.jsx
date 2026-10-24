import { useEffect, useState, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useNotifications } from '../context/NotificationContext';
import api from '../services/api';
import MahasiswaLayout from '../components/MahasiswaLayout';

const JENIS_SURAT_LABEL = {
  surat_aktif_kuliah: 'Surat Aktif Kuliah',
  skl: 'Surat Keterangan Lulus (SKL)',
};

const STATUS_LABEL = {
  PENDING_VERIFIKASI: 'Menunggu',
  PENDING_TTD: 'Diproses',
  SELESAI: 'Selesai',
  DITOLAK: 'Ditolak',
};

const STATUS_CLASS = {
  PENDING_VERIFIKASI: 'wait',
  PENDING_TTD: 'process pulse',
  SELESAI: 'done',
  DITOLAK: 'reject',
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function fmtDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

function fmtDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  const time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${time} WIB`;
}

function relativeTime(iso) {
  if (!iso) return '';
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Baru saja';
  if (mins < 60) return `${mins} menit lalu`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} jam lalu`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days} hari lalu`;
  const months = Math.floor(days / 30);
  return `${months} bulan lalu`;
}

export default function ApplicationList() {
  const navigate = useNavigate();
  const location = useLocation();
  const { lastUpdate, showToast } = useNotifications();

  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filter & Search & Sort & Pagination state
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const perPage = 5;

  // Selected document for Drawer
  const [selectedDoc, setSelectedDoc] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    fetchDocuments();
  }, [lastUpdate]);

  const fetchDocuments = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.get('/applications');
      const docs = res.data?.data?.documents || [];
      setDocuments(docs);

      // If a document was selected in drawer, update its data
      if (selectedDoc) {
        const updated = docs.find((d) => d.id === selectedDoc.id);
        if (updated) setSelectedDoc(updated);
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message);
    } finally {
      setLoading(false);
    }
  };

  // Download PDF
  const handleDownload = async (id) => {
    try {
      setDownloading(true);
      const res = await api.get(`/applications/${id}/download`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `dokumen-${id}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
      showToast('Dokumen PDF berhasil diunduh', 'info');
    } catch (err) {
      alert('Gagal mengunduh dokumen. Pastikan dokumen sudah selesai dan tersedia.');
    } finally {
      setDownloading(false);
    }
  };

  // Filtered & Sorted list
  const filteredDocs = useMemo(() => {
    let arr = [...documents];

    // Status filter
    if (filter === 'wait') {
      arr = arr.filter((d) => d.status === 'PENDING_VERIFIKASI');
    } else if (filter === 'process') {
      arr = arr.filter((d) => d.status === 'PENDING_TTD');
    } else if (filter === 'done') {
      arr = arr.filter((d) => d.status === 'SELESAI');
    } else if (filter === 'reject') {
      arr = arr.filter((d) => d.status === 'DITOLAK');
    }

    // Search query
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      arr = arr.filter((d) => {
        const idMatch = d.id.toLowerCase().includes(q);
        const typeMatch = (JENIS_SURAT_LABEL[d.jenis_surat] || d.jenis_surat).toLowerCase().includes(q);
        const nameMatch = d.data_fields?.nama_lengkap?.toLowerCase().includes(q);
        const tujuanMatch = d.data_fields?.tujuan?.toLowerCase().includes(q);
        const nimMatch = d.data_fields?.nim?.toLowerCase().includes(q);
        return idMatch || typeMatch || nameMatch || tujuanMatch || nimMatch;
      });
    }

    // Sorting
    if (sort === 'newest') {
      arr.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    } else if (sort === 'oldest') {
      arr.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    }

    return arr;
  }, [documents, filter, query, sort]);

  // Counts for tabs & sidebar
  const counts = useMemo(() => {
    const res = { all: documents.length, wait: 0, process: 0, done: 0, reject: 0 };
    documents.forEach((d) => {
      if (d.status === 'PENDING_VERIFIKASI') res.wait++;
      else if (d.status === 'PENDING_TTD') res.process++;
      else if (d.status === 'SELESAI') res.done++;
      else if (d.status === 'DITOLAK') res.reject++;
    });
    return res;
  }, [documents]);

  // Pagination calculation
  const totalPages = Math.max(1, Math.ceil(filteredDocs.length / perPage));
  const currentPage = Math.min(page, totalPages);
  const pagedDocs = useMemo(() => {
    const start = (currentPage - 1) * perPage;
    return filteredDocs.slice(start, start + perPage);
  }, [filteredDocs, currentPage, perPage]);

  // Open Drawer
  const openDrawer = (doc) => {
    setSelectedDoc(doc);
    setDrawerOpen(true);
  };

  const closeDrawer = () => {
    setDrawerOpen(false);
  };

  // Reset filters
  const resetFilters = () => {
    setFilter('all');
    setQuery('');
    setSort('newest');
    setPage(1);
  };

  return (
    <MahasiswaLayout>
      <main className="svd-container">
        {/* ══ Page Head ══ */}
        <div className="svd-page-head" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
          <div>
            <div className="svd-page-title">
              Permohonan
              <span className="svd-badge draft" style={{ fontFamily: 'var(--mono)', fontSize: '11px', padding: '3px 8px' }}>
                {counts.all} total
              </span>
            </div>
            <p className="svd-page-sub">Lacak status dan kelola semua permohonan surat Anda di satu tempat.</p>
          </div>
          <button className="svd-btn svd-btn-primary" onClick={() => navigate('/mahasiswa/applications/new')}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
              <path d="M12 5v14M5 12h14"/>
            </svg>
            Ajukan Baru
          </button>
        </div>

        {error && (
          <div className="svd-notice" style={{ background: 'var(--err-soft)', color: 'var(--err)', borderColor: 'var(--err)', marginBottom: '20px' }}>
            <span>{error}</span>
          </div>
        )}

        {/* ══ Permohonan Layout ══ */}
        <div className="svd-permohonan-layout">
          {/* ── Sidebar ── */}
          <aside className="svd-sidebar" aria-label="Pengaturan tampilan">
            {/* Sort */}
            <div className="svd-side-card">
              <div className="svd-side-title">Urutkan</div>
              <ul className="svd-side-list" role="radiogroup">
                <li>
                  <button
                    className={`svd-side-item ${sort === 'newest' ? 'active' : ''}`}
                    onClick={() => { setSort('newest'); setPage(1); }}
                    role="radio"
                    aria-checked={sort === 'newest'}
                  >
                    <span className="mark"></span>
                    Terbaru
                  </button>
                </li>
                <li>
                  <button
                    className={`svd-side-item ${sort === 'oldest' ? 'active' : ''}`}
                    onClick={() => { setSort('oldest'); setPage(1); }}
                    role="radio"
                    aria-checked={sort === 'oldest'}
                  >
                    <span className="mark"></span>
                    Terlama
                  </button>
                </li>
              </ul>
            </div>

            {/* Stats Summary */}
            <div className="svd-side-card">
              <div className="svd-side-title">Ringkasan</div>
              <div className="svd-side-meta">
                <div className="svd-side-meta-row">
                  <span>Total</span>
                  <strong>{counts.all}</strong>
                </div>
                <div className="svd-side-meta-row">
                  <span>Menunggu</span>
                  <strong>{counts.wait}</strong>
                </div>
                <div className="svd-side-meta-row">
                  <span>Diproses</span>
                  <strong>{counts.process}</strong>
                </div>
                <div className="svd-side-meta-row">
                  <span>Selesai</span>
                  <strong>{counts.done}</strong>
                </div>
                <div className="svd-side-meta-row">
                  <span>Ditolak</span>
                  <strong>{counts.reject}</strong>
                </div>
              </div>
            </div>
          </aside>

          {/* ── Main Column ── */}
          <div className="svd-main">
            {/* Toolbar */}
            <div className="svd-toolbar">
              <div className="svd-filter-tabs" role="tablist">
                <button
                  className={`svd-ftab ${filter === 'all' ? 'active' : ''}`}
                  onClick={() => { setFilter('all'); setPage(1); }}
                >
                  Semua <span className="svd-ftab-count">{counts.all}</span>
                </button>
                <button
                  className={`svd-ftab ${filter === 'wait' ? 'active' : ''}`}
                  onClick={() => { setFilter('wait'); setPage(1); }}
                >
                  Menunggu <span className="svd-ftab-count">{counts.wait}</span>
                </button>
                <button
                  className={`svd-ftab ${filter === 'process' ? 'active' : ''}`}
                  onClick={() => { setFilter('process'); setPage(1); }}
                >
                  Diproses <span className="svd-ftab-count">{counts.process}</span>
                </button>
                <button
                  className={`svd-ftab ${filter === 'done' ? 'active' : ''}`}
                  onClick={() => { setFilter('done'); setPage(1); }}
                >
                  Selesai <span className="svd-ftab-count">{counts.done}</span>
                </button>
                <button
                  className={`svd-ftab ${filter === 'reject' ? 'active' : ''}`}
                  onClick={() => { setFilter('reject'); setPage(1); }}
                >
                  Ditolak <span className="svd-ftab-count">{counts.reject}</span>
                </button>
              </div>

              {/* Inline Search */}
              <div className="svd-search-inline">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <circle cx="11" cy="11" r="7"/><path d="M20 20l-3.2-3.2"/>
                </svg>
                <input
                  type="text"
                  placeholder="Cari nomor, jenis, atau tujuan…"
                  value={query}
                  onChange={(e) => { setQuery(e.target.value); setPage(1); }}
                  autoComplete="off"
                  spellCheck="false"
                />
                {query && (
                  <button className="svd-search-clear" onClick={() => { setQuery(''); setPage(1); }} aria-label="Bersihkan">
                    ✕
                  </button>
                )}
              </div>
            </div>

            {/* List / Loading / Empty */}
            {loading ? (
              <div className="svd-card" style={{ textAlign: 'center', padding: '48px', color: 'var(--text-3)' }}>
                Memuat daftar permohonan…
              </div>
            ) : filteredDocs.length === 0 ? (
              <div className="svd-empty">
                <div className="svd-empty-art">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="11" cy="11" r="7"/><path d="M20 20l-3.2-3.2"/>
                  </svg>
                </div>
                <h3>Tidak ada permohonan ditemukan</h3>
                <p>Coba ubah filter, kata kunci pencarian, atau ajukan permohonan surat baru.</p>
                <button className="svd-btn svd-btn-primary svd-btn-sm" onClick={resetFilters}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>
                  </svg>
                  Reset filter
                </button>
              </div>
            ) : (
              <>
                <section className="svd-list" aria-live="polite">
                  {pagedDocs.map((doc, idx) => (
                    <article
                      key={doc.id}
                      className="svd-item"
                      style={{ '--d': `${idx * 0.04}s` }}
                      tabIndex={0}
                      role="button"
                      onClick={() => openDrawer(doc)}
                    >
                      <div className="svd-item-main">
                        <div className="svd-item-row1">
                          <span className="svd-item-id">{doc.id.slice(0, 8)}…</span>
                          <span className={`svd-badge ${STATUS_CLASS[doc.status] || 'draft'}`}>
                            <span className="svd-badge-dot"></span>
                            {STATUS_LABEL[doc.status] || doc.status}
                          </span>
                        </div>
                        <div className="svd-item-title">
                          {JENIS_SURAT_LABEL[doc.jenis_surat] || doc.jenis_surat}
                        </div>
                        <div className="svd-item-meta">
                          <span>
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                              <circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 1.9"/>
                            </svg>
                            {fmtDate(doc.created_at)}
                          </span>
                          {doc.data_fields?.nama_lengkap && (
                            <span>{doc.data_fields.nama_lengkap}</span>
                          )}
                          {doc.data_fields?.tujuan && (
                            <span>• {doc.data_fields.tujuan}</span>
                          )}
                        </div>
                      </div>
                      <div className="svd-item-right">
                        <span className="svd-item-id" style={{ fontSize: '11px' }}>
                          {relativeTime(doc.updated_at || doc.created_at)}
                        </span>
                        <span className="svd-item-arrow">
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M5 12h14M13 6l6 6-6 6"/>
                          </svg>
                        </span>
                      </div>
                    </article>
                  ))}
                </section>

                {/* Footer & Pagination */}
                <div className="svd-list-footer">
                  <div>
                    Menampilkan <strong style={{ color: 'var(--text-2)' }}>{filteredDocs.length}</strong> permohonan
                  </div>
                  {totalPages > 1 && (
                    <div className="svd-pagination">
                      <button
                        className="svd-page-btn"
                        disabled={currentPage === 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        aria-label="Sebelumnya"
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M15 18l-6-6 6-6"/>
                        </svg>
                      </button>

                      {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                        <button
                          key={p}
                          className={`svd-page-btn ${p === currentPage ? 'active' : ''}`}
                          onClick={() => setPage(p)}
                        >
                          {p}
                        </button>
                      ))}

                      <button
                        className="svd-page-btn"
                        disabled={currentPage === totalPages}
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                        aria-label="Berikutnya"
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M9 18l6-6-6-6"/>
                        </svg>
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </main>

      {/* ══ Detail Drawer ══ */}
      <div
        className={`svd-drawer-overlay ${drawerOpen ? 'open' : ''}`}
        onClick={closeDrawer}
      ></div>

      <aside className={`svd-drawer ${drawerOpen ? 'open' : ''}`} role="dialog" aria-modal="true">
        {selectedDoc && (
          <>
            <div className="svd-drawer-head">
              <div style={{ minWidth: 0 }}>
                <h2>{JENIS_SURAT_LABEL[selectedDoc.jenis_surat] || selectedDoc.jenis_surat}</h2>
                <div className="svd-item-id">ID: {selectedDoc.id}</div>
              </div>
              <button className="svd-drawer-close" onClick={closeDrawer} aria-label="Tutup">
                ✕
              </button>
            </div>

            <div className="svd-drawer-body">
              {/* Ringkasan */}
              <div className="svd-drawer-section">
                <div className="svd-drawer-label">Ringkasan</div>
                <div className="svd-drawer-row">
                  <span>Status</span>
                  <span>
                    <span className={`svd-badge ${STATUS_CLASS[selectedDoc.status] || 'draft'}`}>
                      <span className="svd-badge-dot"></span>
                      {STATUS_LABEL[selectedDoc.status] || selectedDoc.status}
                    </span>
                  </span>
                </div>
                <div className="svd-drawer-row">
                  <span>Diajukan</span>
                  <span>{fmtDateTime(selectedDoc.created_at)}</span>
                </div>
                <div className="svd-drawer-row">
                  <span>Diperbarui</span>
                  <span>{fmtDateTime(selectedDoc.updated_at || selectedDoc.created_at)}</span>
                </div>
                {selectedDoc.data_fields?.nama_lengkap && (
                  <div className="svd-drawer-row">
                    <span>Atas Nama</span>
                    <span>{selectedDoc.data_fields.nama_lengkap}</span>
                  </div>
                )}
                {selectedDoc.data_fields?.nim && (
                  <div className="svd-drawer-row">
                    <span>NIM</span>
                    <span>{selectedDoc.data_fields.nim}</span>
                  </div>
                )}
                {selectedDoc.data_fields?.program_studi && (
                  <div className="svd-drawer-row">
                    <span>Program Studi</span>
                    <span>{selectedDoc.data_fields.program_studi}</span>
                  </div>
                )}
                {selectedDoc.data_fields?.semester && (
                  <div className="svd-drawer-row">
                    <span>Semester</span>
                    <span>{selectedDoc.data_fields.semester}</span>
                  </div>
                )}
                {selectedDoc.data_fields?.tahun_akademik && (
                  <div className="svd-drawer-row">
                    <span>Tahun Akademik</span>
                    <span>{selectedDoc.data_fields.tahun_akademik}</span>
                  </div>
                )}
                {selectedDoc.data_fields?.tujuan && (
                  <div className="svd-drawer-row">
                    <span>Tujuan / Keperluan</span>
                    <span>{selectedDoc.data_fields.tujuan}</span>
                  </div>
                )}
                {selectedDoc.data_fields?.tanggal_lulus && (
                  <div className="svd-drawer-row">
                    <span>Tanggal Lulus</span>
                    <span>{selectedDoc.data_fields.tanggal_lulus}</span>
                  </div>
                )}
                {selectedDoc.data_fields?.ipk && (
                  <div className="svd-drawer-row">
                    <span>IPK</span>
                    <span>{selectedDoc.data_fields.ipk}</span>
                  </div>
                )}
              </div>

              {/* Status Note or Rejection Reason */}
              {selectedDoc.status === 'DITOLAK' && (
                <div className="svd-drawer-section">
                  <div className="svd-drawer-label" style={{ color: 'var(--err)' }}>Alasan Penolakan</div>
                  <div style={{ background: 'var(--err-soft)', color: 'var(--err)', padding: '12px 14px', borderRadius: '8px', fontSize: '13px', lineHeight: '1.6' }}>
                    {selectedDoc.rejection_reason || 'Tidak ada alasan penolakan yang dicantumkan.'}
                  </div>
                </div>
              )}

              {selectedDoc.status === 'SELESAI' && (
                <div className="svd-drawer-section">
                  <div className="svd-drawer-label" style={{ color: 'var(--ok)' }}>Dokumen Selesai</div>
                  <div style={{ background: 'var(--ok-soft)', color: 'var(--ok)', padding: '12px 14px', borderRadius: '8px', fontSize: '13px', lineHeight: '1.6' }}>
                    Surat telah selesai diverifikasi oleh BAAK dan ditandatangani secara elektronik oleh Kaprodi. Siap diunduh dan diverifikasi via QR code.
                  </div>
                </div>
              )}

              {/* Riwayat Proses (Timeline) */}
              <div className="svd-drawer-section">
                <div className="svd-drawer-label">Riwayat Proses</div>
                <div className="svd-timeline">
                  <div className="svd-tl-item done">
                    <div className="svd-tl-title">Permohonan diterima</div>
                    <div className="svd-tl-time">{fmtDateTime(selectedDoc.created_at)}</div>
                  </div>

                  <div className={`svd-tl-item ${
                    selectedDoc.status === 'DITOLAK'
                      ? 'error'
                      : selectedDoc.status === 'PENDING_VERIFIKASI'
                      ? 'active'
                      : 'done'
                  }`}>
                    <div className="svd-tl-title">
                      {selectedDoc.status === 'DITOLAK' ? 'Ditolak' : 'Verifikasi BAAK'}
                    </div>
                    <div className="svd-tl-time">
                      {selectedDoc.status === 'PENDING_VERIFIKASI'
                        ? 'Sedang diproses oleh BAAK'
                        : selectedDoc.status === 'DITOLAK'
                        ? 'Pemeriksaan berkas ditolak'
                        : 'Berkas telah diverifikasi'}
                    </div>
                  </div>

                  {selectedDoc.status !== 'DITOLAK' && (
                    <div className={`svd-tl-item ${
                      selectedDoc.status === 'PENDING_TTD'
                        ? 'active'
                        : selectedDoc.status === 'SELESAI'
                        ? 'done'
                        : ''
                    }`}>
                      <div className="svd-tl-title">Penandatanganan Kaprodi</div>
                      <div className="svd-tl-time">
                        {selectedDoc.status === 'PENDING_TTD'
                          ? 'Menunggu tanda tangan digital Kaprodi'
                          : selectedDoc.status === 'SELESAI'
                          ? 'Telah ditandatangani'
                          : 'Menunggu'}
                      </div>
                    </div>
                  )}

                  {selectedDoc.status !== 'DITOLAK' && (
                    <div className={`svd-tl-item ${selectedDoc.status === 'SELESAI' ? 'done' : ''}`}>
                      <div className="svd-tl-title">Dokumen Terbit</div>
                      <div className="svd-tl-time">
                        {selectedDoc.status === 'SELESAI' ? 'Siap diunduh' : 'Menunggu'}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Drawer Foot Actions */}
            <div className="svd-drawer-foot">
              {selectedDoc.status === 'SELESAI' ? (
                <>
                  <button
                    className="svd-btn svd-btn-outline"
                    onClick={() => {
                      closeDrawer();
                      navigate(`/verify/${selectedDoc.id}`);
                    }}
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/>
                    </svg>
                    Validasi QR
                  </button>
                  <button
                    className="svd-btn svd-btn-primary"
                    disabled={downloading}
                    onClick={() => handleDownload(selectedDoc.id)}
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5M12 15V3"/>
                    </svg>
                    {downloading ? 'Mengunduh…' : 'Unduh PDF'}
                  </button>
                </>
              ) : selectedDoc.status === 'DITOLAK' ? (
                <>
                  <button className="svd-btn svd-btn-outline" onClick={closeDrawer}>
                    Tutup
                  </button>
                  <button
                    className="svd-btn svd-btn-primary"
                    onClick={() => {
                      closeDrawer();
                      navigate(`/mahasiswa/applications/new?type=${selectedDoc.jenis_surat}`);
                    }}
                  >
                    Ajukan Ulang
                  </button>
                </>
              ) : (
                <>
                  <button className="svd-btn svd-btn-outline" onClick={closeDrawer}>
                    Tutup
                  </button>
                  <button
                    className="svd-btn svd-btn-primary"
                    onClick={() => {
                      fetchDocuments();
                      showToast('Status berhasil diperbarui', 'info');
                    }}
                  >
                    Perbarui Status
                  </button>
                </>
              )}
            </div>
          </>
        )}
      </aside>
    </MahasiswaLayout>
  );
}
