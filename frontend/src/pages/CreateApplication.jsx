import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';

const SURAT_AKTIF_FIELDS = [
  { name: 'nama_lengkap', label: 'Nama Lengkap', type: 'text', required: true },
  { name: 'nim', label: 'NIM', type: 'text', required: true },
  { name: 'program_studi', label: 'Program Studi', type: 'text', required: true },
  { name: 'semester', label: 'Semester', type: 'text', required: true },
  { name: 'tahun_akademik', label: 'Tahun Akademik', type: 'text', required: true },
  { name: 'tujuan', label: 'Tujuan Surat', type: 'text', required: true },
];

const SKL_FIELDS = [
  { name: 'nama_lengkap', label: 'Nama Lengkap', type: 'text', required: true },
  { name: 'nim', label: 'NIM', type: 'text', required: true },
  { name: 'program_studi', label: 'Program Studi', type: 'text', required: true },
  { name: 'tanggal_lulus', label: 'Tanggal Lulus', type: 'date', required: true },
  { name: 'ipk', label: 'IPK', type: 'text', required: true },
  { name: 'no_ijazah', label: 'No Ijazah (Opsional)', type: 'text', required: false },
];

export default function CreateApplication() {
  const navigate = useNavigate();
  const [jenisSurat, setJenisSurat] = useState('surat_aktif_kuliah');
  const [formData, setFormData] = useState({});
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fields = jenisSurat === 'surat_aktif_kuliah' ? SURAT_AKTIF_FIELDS : SKL_FIELDS;

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      setFile(e.target.files[0]);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const payload = new FormData();
      payload.append('jenis_surat', jenisSurat);
      
      // Clean up formData to only include fields relevant to current jenisSurat
      const cleanedData = {};
      fields.forEach(f => {
        if (formData[f.name]) {
          cleanedData[f.name] = formData[f.name];
        }
      });
      
      payload.append('data_fields', JSON.stringify(cleanedData));
      
      if (file) {
        payload.append('syarat', file); // Use 'syarat' as per latest update
      }

      await api.post('/applications', payload, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      
      navigate('/mahasiswa/applications');
    } catch (err) {
      const msg = err.response?.data?.message || err.message;
      const details = err.response?.data?.errors;
      setError(details ? `${msg}: ${details.join(', ')}` : msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container">
      <div className="top-nav">
        <h2>Ajukan Permohonan Surat</h2>
        <button className="btn btn-secondary" onClick={() => navigate('/mahasiswa/dashboard')}>
          Kembali
        </button>
      </div>

      <div className="card" style={{ maxWidth: 800, margin: '0 auto' }}>
        {error && <div className="alert alert-danger">{error}</div>}
        
        <form onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label className="form-label">Jenis Surat</label>
            <select 
              className="form-control"
              value={jenisSurat} 
              onChange={(e) => {
                setJenisSurat(e.target.value);
                setFormData({});
                setFile(null);
              }}
            >
              <option value="surat_aktif_kuliah">Surat Aktif Kuliah</option>
              <option value="skl">Surat Keterangan Lulus (SKL)</option>
            </select>
          </div>

          <div className="grid grid-2">
            {fields.map(field => (
              <div key={field.name} className="form-group">
                <label className="form-label">{field.label} {field.required && <span style={{color: 'red'}}>*</span>}</label>
                <input
                  type={field.type}
                  name={field.name}
                  className="form-control"
                  required={field.required}
                  value={formData[field.name] || ''}
                  onChange={handleChange}
                />
              </div>
            ))}
          </div>

          <div className="form-group" style={{ marginTop: '1rem' }}>
            <label className="form-label">Unggah Syarat (PDF/JPG/PNG) <span style={{color: 'red'}}>*</span></label>
            <input
              type="file"
              className="form-control"
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={handleFileChange}
              required
            />
            <small style={{ color: 'var(--text-secondary)' }}>Maksimal ukuran file: 5MB</small>
          </div>

          <div style={{ marginTop: '2rem', textAlign: 'right' }}>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Mengirim...' : 'Kirim Permohonan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
