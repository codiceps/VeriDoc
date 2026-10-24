import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import api from '../services/api';
import MahasiswaLayout from '../components/MahasiswaLayout';

const STATUS_LABELS = {
  PENDING_VERIFIKASI: 'Menunggu Verifikasi BAAK',
  PENDING_TTD: 'Menunggu TTD Kaprodi',
  SELESAI: 'Selesai',
  DITOLAK: 'Ditolak',
};

const STATUS_CLASS = {
  PENDING_VERIFIKASI: 'wait',
  PENDING_TTD: 'process pulse',
  SELESAI: 'done',
  DITOLAK: 'reject',
};

const JENIS_SURAT_LABEL = {
  surat_aktif_kuliah: 'Surat Aktif Kuliah',
  skl: 'Surat Keterangan Lulus (SKL)',
};

export default function ApplicationDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [doc, setDoc] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    fetchDetail();
  }, [id]);

  const fetchDetail = async () => {
    try {
      setLoading(true);
      const res = await api.get(`/applications/${id}`);
      setDoc(res.data.data.document);
    } catch (err) {
      if (err.response?.status === 403 || err.response?.status === 404) {
        setError('Dokumen tidak ditemukan atau Anda tidak memiliki akses.');
      } else {
        setError(err.response?.data?.message || err.message);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async () => {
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
    } catch (err) {
      alert('Gagal mengunduh dokumen. Pastikan dokumen sudah selesai dan tersedia.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <MahasiswaLayout>
      <main className="svd-container">
        <div className="svd-page-head">
          <Link to="/mahasiswa/applications" className="svd-back">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 12H5M11 6l-6 6 6 6"/>
            </svg>
            Kembali ke Daftar Permohonan
          </Link>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <h1 className="svd-page-title">
                {doc ? (JENIS_SURAT_LABEL[doc.jenis_surat] || doc.jenis_surat) : 'Detail Permohonan'}
                {doc && (
                  <span className={`svd-badge ${STATUS_CLASS[doc.status] || 'draft'}`}>
                    <span className="svd-badge-dot"></span>
                    {STATUS_LABELS[doc.status] || doc.status}
                  </span>
                )}
              </h1>
              <div className="svd-item-id" style={{ marginTop: '4px' }}>
                Nomor ID: {id}
              </div>
            </div>

            {doc && doc.status === 'SELESAI' && (
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  className="svd-btn svd-btn-outline"
                  onClick={() => navigate(`/verify/${id}`)}
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/>
                  </svg>
                  Validasi QR
                </button>
                <button
                  className="svd-btn svd-btn-primary"
                  disabled={downloading}
                  onClick={handleDownload}
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5M12 15V3"/>
                  </svg>
                  {downloading ? 'Mengunduh…' : 'Unduh PDF'}
                </button>
              </div>
            )}
          </div>
        </div>

        {loading ? (
          <div className="svd-card" style={{ textAlign: 'center', padding: '48px', color: 'var(--text-3)' }}>
            Memuat detail permohonan…
          </div>
        ) : error ? (
          <div className="svd-card" style={{ padding: '32px', textAlign: 'center' }}>
            <div className="svd-notice" style={{ background: 'var(--err-soft)', color: 'var(--err)', borderColor: 'var(--err)', display: 'inline-flex' }}>
              <span>{error}</span>
            </div>
            <div style={{ marginTop: '20px' }}>
              <button className="svd-btn svd-btn-outline" onClick={() => navigate('/mahasiswa/applications')}>
                Kembali ke Permohonan
              </button>
            </div>
          </div>
        ) : doc ? (
          <div className="svd-card">
            {/* Rejection Alert */}
            {doc.status === 'DITOLAK' && (
              <div className="svd-notice" style={{ background: 'var(--err-soft)', color: 'var(--err)', borderColor: 'var(--err)', marginBottom: '24px' }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="9"/><path d="M15 9l-6 6M9 9l6 6"/>
                </svg>
                <div>
                  <strong>Permohonan Ditolak:</strong> {doc.rejection_reason || 'Pemeriksaan berkas belum memenuhi persyaratan.'}
                </div>
              </div>
            )}

            {/* Selesai Alert */}
            {doc.status === 'SELESAI' && (
              <div className="svd-notice" style={{ background: 'var(--ok-soft)', color: 'var(--ok)', borderColor: 'var(--ok)', marginBottom: '24px' }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 11.1V12a10 10 0 1 1-5.9-9.1"/><path d="M9 11l3 3L22 4"/>
                </svg>
                <div>
                  <strong>Dokumen Siap Diunduh:</strong> Surat telah ditandatangani secara digital oleh Kaprodi dan dilengkapi stempel kampus serta QR validasi resmi.
                </div>
              </div>
            )}

            {/* Timeline Progress */}
            <div style={{ marginBottom: '32px', padding: '20px', background: 'var(--surface-2)', borderRadius: 'var(--r-lg)' }}>
              <div className="svd-drawer-label" style={{ marginBottom: '14px' }}>Status &amp; Riwayat Proses</div>
              <div className="svd-timeline">
                <div className="svd-tl-item done">
                  <div className="svd-tl-title">Permohonan Diterima</div>
                  <div className="svd-tl-time">{new Date(doc.created_at).toLocaleString('id-ID')}</div>
                </div>

                <div className={`svd-tl-item ${
                  doc.status === 'DITOLAK'
                    ? 'error'
                    : doc.status === 'PENDING_VERIFIKASI'
                    ? 'active'
                    : 'done'
                }`}>
                  <div className="svd-tl-title">
                    {doc.status === 'DITOLAK' ? 'Pemeriksaan Ditolak' : 'Verifikasi BAAK'}
                  </div>
                  <div className="svd-tl-time">
                    {doc.status === 'PENDING_VERIFIKASI'
                      ? 'Sedang dalam antrean pemeriksaan BAAK'
                      : doc.status === 'DITOLAK'
                      ? 'Berkas ditolak oleh BAAK'
                      : 'Berkas telah diverifikasi'}
                  </div>
                </div>

                {doc.status !== 'DITOLAK' && (
                  <div className={`svd-tl-item ${
                    doc.status === 'PENDING_TTD'
                      ? 'active'
                      : doc.status === 'SELESAI'
                      ? 'done'
                      : ''
                  }`}>
                    <div className="svd-tl-title">Penandatanganan Kaprodi</div>
                    <div className="svd-tl-time">
                      {doc.status === 'PENDING_TTD'
                        ? 'Menunggu tanda tangan digital Kaprodi'
                        : doc.status === 'SELESAI'
                        ? 'Telah ditandatangani'
                        : 'Menunggu'}
                    </div>
                  </div>
                )}

                {doc.status !== 'DITOLAK' && (
                  <div className={`svd-tl-item ${doc.status === 'SELESAI' ? 'done' : ''}`}>
                    <div className="svd-tl-title">Dokumen Diterbitkan</div>
                    <div className="svd-tl-time">
                      {doc.status === 'SELESAI' ? 'Dokumen siap diunduh' : 'Menunggu'}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Grid 2 Details */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px' }}>
              <div>
                <h3 style={{ fontSize: '15px', fontWeight: 600, marginBottom: '14px' }}>Data Pemohon</h3>
                <div style={{ background: 'var(--surface-2)', padding: '16px 20px', borderRadius: 'var(--r-lg)', border: '1px solid var(--line)' }}>
                  {Object.entries(doc.data_fields || {}).map(([key, value]) => {
                    if (key === 'uploaded_files') return null;
                    return (
                      <div key={key} style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', padding: '8px 0', borderBottom: '1px solid var(--line)', fontSize: '13.5px' }}>
                        <span style={{ color: 'var(--text-3)' }}>
                          {key.split('_').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')}
                        </span>
                        <span style={{ color: 'var(--text)', fontWeight: 500, textAlign: 'right' }}>
                          {typeof value === 'object' ? JSON.stringify(value) : String(value)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <h3 style={{ fontSize: '15px', fontWeight: 600, marginBottom: '14px' }}>Informasi Permohonan</h3>
                <div style={{ background: 'var(--surface-2)', padding: '16px 20px', borderRadius: 'var(--r-lg)', border: '1px solid var(--line)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', padding: '8px 0', borderBottom: '1px solid var(--line)', fontSize: '13.5px' }}>
                    <span style={{ color: 'var(--text-3)' }}>ID Permohonan</span>
                    <span style={{ fontFamily: 'var(--mono)', fontSize: '12px' }}>{doc.id}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', padding: '8px 0', borderBottom: '1px solid var(--line)', fontSize: '13.5px' }}>
                    <span style={{ color: 'var(--text-3)' }}>Tanggal Pengajuan</span>
                    <span>{new Date(doc.created_at).toLocaleString('id-ID')}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', padding: '8px 0', borderBottom: '1px solid var(--line)', fontSize: '13.5px' }}>
                    <span style={{ color: 'var(--text-3)' }}>Pembaruan Terakhir</span>
                    <span>{new Date(doc.updated_at || doc.created_at).toLocaleString('id-ID')}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', padding: '8px 0', fontSize: '13.5px' }}>
                    <span style={{ color: 'var(--text-3)' }}>File Syarat</span>
                    <span>{doc.pdf_path ? 'Terlampir' : 'Tidak ada berkas fisik'}</span>
                  </div>
                </div>

                {doc.status === 'SELESAI' && (
                  <div style={{ marginTop: '20px' }}>
                    <button
                      className="svd-btn svd-btn-primary"
                      disabled={downloading}
                      onClick={handleDownload}
                      style={{ width: '100%' }}
                    >
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5M12 15V3"/>
                      </svg>
                      {downloading ? 'Mengunduh…' : 'Unduh Dokumen PDF Resmi'}
                    </button>
                  </div>
                )}

                {doc.status === 'DITOLAK' && (
                  <div style={{ marginTop: '20px' }}>
                    <button
                      className="svd-btn svd-btn-primary"
                      onClick={() => navigate(`/mahasiswa/applications/new?type=${doc.jenis_surat}`)}
                      style={{ width: '100%' }}
                    >
                      Ajukan Ulang Permohonan
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : null}
      </main>
    </MahasiswaLayout>
  );
}
