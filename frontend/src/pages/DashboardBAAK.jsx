import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { useNotifications } from '../context/NotificationContext';

export default function DashboardBAAK() {
  const { user, logout } = useAuth();
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedApp, setSelectedApp] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  const { lastUpdate } = useNotifications();

  useEffect(() => {
    fetchApplications();
  }, [lastUpdate]);

  const fetchApplications = async () => {
    try {
      setLoading(true);
      const res = await api.get('/baak/applications');
      setApplications(res.data.data.documents);
    } catch (err) {
      setError('Gagal memuat antrean permohonan.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    try { await api.post('/auth/logout'); } catch {}
    logout();
  };

  const openDetail = async (id) => {
    try {
      const res = await api.get(`/baak/applications/${id}`);
      setSelectedApp(res.data.data.document);
      setRejectReason('');
      setIsModalOpen(true);
    } catch (err) {
      alert('Gagal memuat detail permohonan');
    }
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setSelectedApp(null);
    setRejectReason('');
  };

  const handleVerify = async (action) => {
    if (action === 'reject' && !rejectReason.trim()) {
      alert('Alasan penolakan wajib diisi');
      return;
    }

    try {
      setActionLoading(true);
      await api.post(`/baak/applications/${selectedApp.id}/verify`, {
        action,
        reason: action === 'reject' ? rejectReason : undefined
      });
      alert(`Permohonan berhasil di${action === 'forward' ? 'teruskan' : 'tolak'}.`);
      closeModal();
      fetchApplications();
    } catch (err) {
      alert(err.response?.data?.message || 'Terjadi kesalahan saat memproses permohonan.');
    } finally {
      setActionLoading(false);
    }
  };

  const downloadPdf = async (id) => {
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
      alert('Gagal mengunduh dokumen, atau dokumen belum tersedia.');
    }
  };

  return (
    <div className="container">
      <div className="top-nav">
        <div>
          <h2>Dashboard BAAK</h2>
          <p style={{ color: 'var(--text-secondary)' }}>Selamat datang, {user?.name}</p>
        </div>
        <button className="btn btn-secondary" onClick={handleLogout}>Logout</button>
      </div>

      <div className="card">
        <h3>Antrean Verifikasi Dokumen</h3>
        
        {error && <div className="alert alert-danger">{error}</div>}
        
        {loading ? (
          <p>Memuat antrean...</p>
        ) : applications.length === 0 ? (
          <p>Tidak ada permohonan yang menunggu verifikasi saat ini.</p>
        ) : (
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Mahasiswa</th>
                  <th>Jenis Surat</th>
                  <th>Tanggal Pengajuan</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {applications.map((app) => (
                  <tr key={app.id}>
                    <td>
                      <div><strong>{app.user.name}</strong></div>
                      <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>{app.user.email}</div>
                    </td>
                    <td>{app.jenis_surat.replace(/_/g, ' ').toUpperCase()}</td>
                    <td>{new Date(app.created_at).toLocaleString('id-ID')}</td>
                    <td>
                      <button className="btn btn-primary" style={{ padding: '0.5rem 1rem' }} onClick={() => openDetail(app.id)}>
                        Tinjau
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {isModalOpen && selectedApp && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3>Detail Permohonan</h3>
              <button className="modal-close" onClick={closeModal}>&times;</button>
            </div>
            <div className="modal-body">
              <div style={{ display: 'grid', gap: '1rem', gridTemplateColumns: '1fr 1fr' }}>
                <div>
                  <h4 style={{ marginBottom: '0.5rem' }}>Pemohon</h4>
                  <p style={{ margin: 0 }}><strong>Nama:</strong> {selectedApp.user.name}</p>
                  <p style={{ margin: 0 }}><strong>Email:</strong> {selectedApp.user.email}</p>
                </div>
                <div>
                  <h4 style={{ marginBottom: '0.5rem' }}>Dokumen</h4>
                  <p style={{ margin: 0 }}><strong>ID:</strong> {selectedApp.id}</p>
                  <p style={{ margin: 0 }}><strong>Jenis:</strong> {selectedApp.jenis_surat.replace(/_/g, ' ').toUpperCase()}</p>
                </div>
              </div>

              <div style={{ marginTop: '1.5rem', backgroundColor: 'var(--bg-color)', padding: '1rem', borderRadius: 'var(--radius-md)' }}>
                <h4 style={{ marginTop: 0, marginBottom: '0.75rem' }}>Data Input Mahasiswa</h4>
                {Object.entries(selectedApp.data_fields).map(([key, value]) => {
                  if (key === 'uploaded_files') return null;
                  return (
                    <div key={key} style={{ marginBottom: '0.5rem' }}>
                      <strong>{key.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')}:</strong>{' '}
                      {typeof value === 'object' ? JSON.stringify(value) : value}
                    </div>
                  );
                })}
              </div>

              {selectedApp.data_fields.uploaded_files && Array.isArray(selectedApp.data_fields.uploaded_files) && selectedApp.data_fields.uploaded_files.length > 0 && (
                <div style={{ marginTop: '1.5rem' }}>
                  <h4 style={{ marginBottom: '0.5rem' }}>File Lampiran (Syarat)</h4>
                  <ul style={{ paddingLeft: '1.5rem', margin: 0 }}>
                    {selectedApp.data_fields.uploaded_files.map((file, idx) => {
                      const filename = file.path.replace('uploads/', '').replace('uploads\\\\', '');
                      return (
                        <li key={idx}>
                          <button 
                            className="btn btn-secondary" 
                            style={{ padding: '0.25rem 0.5rem', fontSize: '0.875rem' }}
                            onClick={async () => {
                              try {
                                const res = await api.get(`/applications/${selectedApp.id}/files/${filename}`, { responseType: 'blob' });
                                const url = window.URL.createObjectURL(new Blob([res.data]));
                                window.open(url, '_blank');
                              } catch (e) {
                                alert('Gagal memuat file');
                              }
                            }}
                          >
                            Buka {file.originalName}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              <div style={{ marginTop: '1.5rem' }}>
                <label className="form-label">Alasan Penolakan (Wajib jika menolak):</label>
                <textarea
                  className="form-control"
                  rows="3"
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Contoh: File lampiran buram, silakan upload ulang."
                ></textarea>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={closeModal} disabled={actionLoading}>
                Batal
              </button>
              <button className="btn btn-secondary" style={{ color: 'var(--danger-color)', borderColor: 'var(--danger-color)' }} onClick={() => handleVerify('reject')} disabled={actionLoading}>
                Tolak
              </button>
              <button className="btn btn-primary" style={{ backgroundColor: 'var(--success-color)' }} onClick={() => handleVerify('forward')} disabled={actionLoading}>
                Teruskan (Valid)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
