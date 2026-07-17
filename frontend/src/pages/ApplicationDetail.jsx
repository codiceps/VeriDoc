import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../services/api';

const STATUS_ORDER = ['PENDING_VERIFIKASI', 'PENDING_TTD', 'SELESAI'];
const STATUS_LABELS = {
  PENDING_VERIFIKASI: 'Verifikasi BAAK',
  PENDING_TTD: 'Tanda Tangan Kaprodi',
  SELESAI: 'Selesai',
  DITOLAK: 'Ditolak'
};

const JENIS_SURAT_LABEL = {
  surat_aktif_kuliah: 'Surat Aktif Kuliah',
  skl: 'Surat Keterangan Lulus (SKL)'
};

export default function ApplicationDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [doc, setDoc] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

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
      const res = await api.get(`/applications/${id}/download`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `dokumen-${id}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
    } catch (err) {
      alert('Gagal mengunduh dokumen.');
    }
  };

  if (loading) {
    return <div className="container" style={{ textAlign: 'center', padding: '2rem' }}>Memuat detail...</div>;
  }

  if (error) {
    return (
      <div className="container">
        <div className="alert alert-danger">{error}</div>
        <button className="btn btn-secondary" onClick={() => navigate('/mahasiswa/applications')}>Kembali</button>
      </div>
    );
  }

  if (!doc) return null;

  const currentStatusIndex = STATUS_ORDER.indexOf(doc.status);
  const isRejected = doc.status === 'DITOLAK';

  const renderProgressBar = () => {
    const steps = [
      { key: 'DIAJUKAN', label: 'Diajukan' },
      { key: 'PENDING_VERIFIKASI', label: 'Verifikasi BAAK' },
      { key: 'PENDING_TTD', label: 'Tanda Tangan Kaprodi' },
      { key: 'SELESAI', label: 'Selesai' }
    ];

    // Map doc.status to step index to determine completion
    let activeIndex = 0; // DIAJUKAN is index 0
    if (doc.status === 'PENDING_VERIFIKASI') activeIndex = 1;
    if (doc.status === 'PENDING_TTD') activeIndex = 2;
    if (doc.status === 'SELESAI') activeIndex = 3;

    return (
      <div className="progress-container" style={{ marginBottom: '4rem' }}>
        {steps.map((step, index) => {
          let className = 'progress-step';
          if (isRejected) {
            if (index <= activeIndex) className += ' completed';
            if (doc.status === 'DITOLAK' && index === activeIndex + 1) className += ' active'; 
          } else {
            if (index < activeIndex) className += ' completed';
            if (index === activeIndex) className += ' active';
          }

          // If rejected, override the active step color manually or use danger
          const stepStyle = isRejected && index === activeIndex + 1 
            ? { backgroundColor: 'var(--danger-color)', borderColor: 'var(--danger-color)', color: 'white' } 
            : {};

          return (
            <div key={step.key} className={className} style={stepStyle}>
              {index < activeIndex || (isRejected && index <= activeIndex) ? '✓' : index + 1}
              <div className="progress-label" style={isRejected && index === activeIndex + 1 ? { color: 'var(--danger-color)' } : {}}>
                {isRejected && index === activeIndex + 1 ? 'Ditolak' : step.label}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="container">
      <div className="top-nav">
        <h2>Detail Permohonan: {JENIS_SURAT_LABEL[doc.jenis_surat] || doc.jenis_surat}</h2>
        <button className="btn btn-secondary" onClick={() => navigate('/mahasiswa/applications')}>
          Kembali
        </button>
      </div>

      <div className="card">
        {renderProgressBar()}

        {isRejected && (
          <div className="alert alert-danger" style={{ marginBottom: '2rem' }}>
            <strong>Permohonan Ditolak:</strong> {doc.rejection_reason}
          </div>
        )}

        <div className="grid grid-2">
          <div>
            <h3>Data Pemohon</h3>
            <div style={{ backgroundColor: 'var(--bg-color)', padding: '1rem', borderRadius: 'var(--radius-md)' }}>
              {Object.entries(doc.data_fields).map(([key, value]) => {
                if (key === 'uploaded_files') return null; // Handle uploaded_files separately or hide it
                return (
                  <div key={key} style={{ marginBottom: '0.5rem' }}>
                    <strong>{key.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')}:</strong>{' '}
                    {typeof value === 'object' ? JSON.stringify(value) : value}
                  </div>
                );
              })}
            </div>
          </div>
          
          <div>
            <h3>Informasi Dokumen</h3>
            <div style={{ backgroundColor: 'var(--bg-color)', padding: '1rem', borderRadius: 'var(--radius-md)' }}>
              <div style={{ marginBottom: '0.5rem' }}><strong>ID:</strong> {doc.id}</div>
              <div style={{ marginBottom: '0.5rem' }}><strong>Tanggal Pengajuan:</strong> {new Date(doc.created_at).toLocaleString('id-ID')}</div>
              <div style={{ marginBottom: '0.5rem' }}><strong>Update Terakhir:</strong> {new Date(doc.updated_at).toLocaleString('id-ID')}</div>
              <div style={{ marginBottom: '0.5rem' }}>
                <strong>File Syarat:</strong> {doc.pdf_path ? 'Terlampir' : 'Tidak ada (JSON body only)'}
              </div>
            </div>

            {doc.status === 'SELESAI' && (
              <div style={{ marginTop: '1.5rem' }}>
                <button className="btn btn-primary" onClick={handleDownload} style={{ width: '100%' }}>
                  Unduh Dokumen PDF
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
