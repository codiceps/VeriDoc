import { useAuth } from '../context/AuthContext';
import { Link } from 'react-router-dom';
import api from '../services/api';

export default function DashboardMahasiswa() {
  const { user, logout } = useAuth();

  const handleLogout = async () => {
    try { await api.post('/auth/logout'); } catch {}
    logout();
  };

  return (
    <div className="container">
      <div className="top-nav">
        <h1>Dashboard Mahasiswa</h1>
        <button className="btn btn-secondary" onClick={handleLogout}>Logout</button>
      </div>
      
      <div className="card" style={{ marginBottom: '2rem' }}>
        <h2>Selamat datang, {user?.name}</h2>
        <p style={{ color: 'var(--text-secondary)' }}>Gunakan menu di bawah untuk mengelola permohonan surat Anda.</p>
      </div>

      <div className="grid grid-2">
        <div className="card" style={{ textAlign: 'center', padding: '3rem 2rem' }}>
          <h3>Daftar Permohonan</h3>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>Lihat status dan unduh dokumen permohonan surat Anda.</p>
          <Link to="/mahasiswa/applications" className="btn btn-primary">Lihat Daftar Permohonan</Link>
        </div>

        <div className="card" style={{ textAlign: 'center', padding: '3rem 2rem' }}>
          <h3>Ajukan Surat Baru</h3>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>Buat permohonan Surat Aktif Kuliah atau SKL baru.</p>
          <Link to="/mahasiswa/applications/new" className="btn btn-primary">Ajukan Surat</Link>
        </div>
      </div>
    </div>
  );
}
