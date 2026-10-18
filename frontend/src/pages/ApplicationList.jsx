import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useNotifications } from '../context/NotificationContext';

const STATUS_BADGE = {
  PENDING_VERIFIKASI: 'badge-warning',
  PENDING_TTD: 'badge-info',
  SELESAI: 'badge-success',
  DITOLAK: 'badge-danger'
};

const STATUS_LABEL = {
  PENDING_VERIFIKASI: 'Menunggu Verifikasi',
  PENDING_TTD: 'Menunggu TTD',
  SELESAI: 'Selesai',
  DITOLAK: 'Ditolak'
};

const JENIS_SURAT_LABEL = {
  surat_aktif_kuliah: 'Surat Aktif Kuliah',
  skl: 'Surat Keterangan Lulus (SKL)'
};

export default function ApplicationList() {
  const navigate = useNavigate();
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const { lastUpdate } = useNotifications();

  useEffect(() => {
    fetchDocuments();
  }, [lastUpdate]);

  const fetchDocuments = async () => {
    try {
      setLoading(true);
      const res = await api.get('/applications');
      setDocuments(res.data.data.documents || []);
    } catch (err) {
      setError(err.response?.data?.message || err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async (id) => {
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
      alert('Gagal mengunduh dokumen. Pastikan dokumen sudah selesai dan tersedia.');
    }
  };

  return (
    <div className="container">
      <div className="top-nav">
        <h2>Daftar Permohonan Surat</h2>
        <div>
          <button className="btn btn-secondary" style={{ marginRight: '1rem' }} onClick={() => navigate('/mahasiswa/dashboard')}>
            Kembali
          </button>
          <button className="btn btn-primary" onClick={() => navigate('/mahasiswa/applications/new')}>
            Ajukan Baru
          </button>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}
      
      {loading ? (
        <div style={{ textAlign: 'center', padding: '2rem' }}>Memuat data...</div>
      ) : documents.length === 0 ? (
        <div className="card" style={{ textAlign: 'center' }}>
          <p>Belum ada permohonan surat.</p>
        </div>
      ) : (
        <div className="grid grid-2">
          {documents.map(doc => (
            <div key={doc.id} className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
                <h3 style={{ margin: 0 }}>{JENIS_SURAT_LABEL[doc.jenis_surat] || doc.jenis_surat}</h3>
                <span className={`badge ${STATUS_BADGE[doc.status]}`}>
                  {STATUS_LABEL[doc.status] || doc.status}
                </span>
              </div>
              
              <div style={{ color: 'var(--text-secondary)', marginBottom: '1rem', fontSize: '0.9rem' }}>
                <p style={{ margin: '0 0 0.5rem 0' }}><strong>Tanggal:</strong> {new Date(doc.created_at).toLocaleDateString('id-ID')}</p>
                {doc.data_fields?.nama_lengkap && (
                  <p style={{ margin: 0 }}><strong>Atas Nama:</strong> {doc.data_fields.nama_lengkap}</p>
                )}
              </div>

              {doc.status === 'DITOLAK' && doc.rejection_reason && (
                <div className="alert alert-danger" style={{ padding: '0.75rem', fontSize: '0.875rem' }}>
                  <strong>Alasan Penolakan:</strong> {doc.rejection_reason}
                </div>
              )}

              <div style={{ marginTop: '1.5rem', display: 'flex', gap: '0.5rem' }}>
                <button 
                  className="btn btn-secondary" 
                  style={{ flex: 1 }}
                  onClick={() => navigate(`/mahasiswa/applications/${doc.id}`)}
                >
                  Detail
                </button>
                {doc.status === 'SELESAI' && (
                  <button 
                    className="btn btn-primary" 
                    style={{ flex: 1 }}
                    onClick={() => handleDownload(doc.id)}
                  >
                    Unduh PDF
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
