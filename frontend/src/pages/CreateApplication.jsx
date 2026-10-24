import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import api from '../services/api';
import MahasiswaLayout from '../components/MahasiswaLayout';

const SURAT_AKTIF_FIELDS = [
  { name: 'nama_lengkap', label: 'Nama Lengkap', type: 'text', required: true, placeholder: 'Contoh: Ahmad Dahlan' },
  { name: 'nim', label: 'NIM', type: 'text', required: true, placeholder: 'Contoh: 2110511001' },
  { name: 'program_studi', label: 'Program Studi', type: 'text', required: true, placeholder: 'Contoh: Informatika' },
  { name: 'semester', label: 'Semester', type: 'text', required: true, placeholder: 'Contoh: 6' },
  { name: 'tahun_akademik', label: 'Tahun Akademik', type: 'text', required: true, placeholder: 'Contoh: 2024/2025' },
  { name: 'tujuan', label: 'Keperluan / Tujuan Surat', type: 'text', required: true, placeholder: 'Contoh: Pengajuan Beasiswa Bank Indonesia 2025' },
];

const SKL_FIELDS = [
  { name: 'nama_lengkap', label: 'Nama Lengkap', type: 'text', required: true, placeholder: 'Contoh: Ahmad Dahlan' },
  { name: 'nim', label: 'NIM', type: 'text', required: true, placeholder: 'Contoh: 2110511001' },
  { name: 'program_studi', label: 'Program Studi', type: 'text', required: true, placeholder: 'Contoh: Informatika' },
  { name: 'tanggal_lulus', label: 'Tanggal Lulus', type: 'date', required: true, placeholder: '' },
  { name: 'ipk', label: 'IPK Terakhir', type: 'text', required: true, placeholder: 'Contoh: 3.85' },
  { name: 'no_ijazah', label: 'No Ijazah (Opsional)', type: 'text', required: false, placeholder: 'Kosongkan jika belum terbit' },
  { name: 'tujuan', label: 'Keperluan / Tujuan Surat', type: 'text', required: false, placeholder: 'Contoh: Persyaratan Lamaran Pekerjaan' },
];

function formatSize(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

export default function CreateApplication() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const { showToast } = useNotifications();

  // Wizard current step: 1, 2, 3, 4
  const [currentStep, setCurrentStep] = useState(1);
  const [submittedId, setSubmittedId] = useState(null);

  // Form State
  const initialType = searchParams.get('type') === 'skl' ? 'skl' : 'surat_aktif_kuliah';
  const [jenisSurat, setJenisSurat] = useState(initialType);
  const [formData, setFormData] = useState({
    nama_lengkap: user?.name || '',
    nim: '',
    program_studi: '',
    semester: '',
    tahun_akademik: '',
    tujuan: '',
    tanggal_lulus: '',
    ipk: '',
    no_ijazah: '',
    instansi: '',
    contact: '',
    notes: '',
  });

  const [errors, setErrors] = useState({});
  const [files, setFiles] = useState([]);
  const [isDragOver, setIsDragOver] = useState(false);
  const [loading, setLoading] = useState(false);
  const [submitError, setSubmitError] = useState(null);

  // Sync user name when user loads
  useEffect(() => {
    if (user?.name && !formData.nama_lengkap) {
      setFormData((prev) => ({ ...prev, nama_lengkap: user.name }));
    }
  }, [user]);

  // Active fields definition based on jenisSurat
  const activeFields = jenisSurat === 'surat_aktif_kuliah' ? SURAT_AKTIF_FIELDS : SKL_FIELDS;

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  };

  // ── Step Validation ──
  const validateStep2 = () => {
    const newErrors = {};
    activeFields.forEach((field) => {
      if (field.required) {
        const val = formData[field.name];
        if (!val || !String(val).trim()) {
          newErrors[field.name] = `${field.label} wajib diisi.`;
        }
      }
    });

    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) {
      showToast('Mohon lengkapi semua kolom yang wajib diisi', 'err');
      return false;
    }
    return true;
  };

  // ── Step Navigation ──
  const handleNext = () => {
    if (currentStep === 1) {
      setCurrentStep(2);
    } else if (currentStep === 2) {
      if (validateStep2()) {
        setCurrentStep(3);
      }
    } else if (currentStep === 3) {
      setCurrentStep(4);
    } else if (currentStep === 4) {
      handleSubmit();
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep((prev) => prev - 1);
    }
  };

  // ── File Management ──
  const handleFileSelect = (newFiles) => {
    const validFiles = [];
    const MAX_SIZE = 5 * 1024 * 1024; // 5MB

    for (let i = 0; i < newFiles.length; i++) {
      const f = newFiles[i];
      if (f.size > MAX_SIZE) {
        showToast(`Ukuran file "${f.name}" melebihi 5 MB`, 'err');
        continue;
      }
      validFiles.push(f);
    }

    if (validFiles.length > 0) {
      setFiles((prev) => [...prev, ...validFiles]);
      showToast(`${validFiles.length} berkas berhasil ditambahkan`, 'info');
    }
  };

  const removeFile = (index) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  // ── Submit Application ──
  const handleSubmit = async () => {
    setLoading(true);
    setSubmitError(null);

    try {
      const payload = new FormData();
      payload.append('jenis_surat', jenisSurat);

      // Extract cleaned fields matching schema
      const cleanedData = {};
      activeFields.forEach((f) => {
        if (formData[f.name] !== undefined && formData[f.name] !== null) {
          cleanedData[f.name] = formData[f.name];
        }
      });

      // Extra metadata
      if (formData.instansi) cleanedData.instansi = formData.instansi;
      if (formData.contact) cleanedData.contact = formData.contact;
      if (formData.notes) cleanedData.notes = formData.notes;

      payload.append('data_fields', JSON.stringify(cleanedData));

      // Append files with key 'syarat' as accepted by backend multer
      files.forEach((f) => {
        payload.append('syarat', f);
      });

      const res = await api.post('/applications', payload, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      const newId = res.data?.data?.id || 'SVD-' + Date.now();
      setSubmittedId(newId);
      showToast('Permohonan berhasil dikirim!', 'info');
    } catch (err) {
      const msg = err.response?.data?.message || err.message;
      const details = err.response?.data?.errors;
      setSubmitError(details ? `${msg}: ${details.join(', ')}` : msg);
      showToast(msg, 'err');
    } finally {
      setLoading(false);
    }
  };

  // Reset form
  const handleReset = () => {
    setCurrentStep(1);
    setSubmittedId(null);
    setFiles([]);
    setSubmitError(null);
    setFormData({
      nama_lengkap: user?.name || '',
      nim: '',
      program_studi: '',
      semester: '',
      tahun_akademik: '',
      tujuan: '',
      tanggal_lulus: '',
      ipk: '',
      no_ijazah: '',
      instansi: '',
      contact: '',
      notes: '',
    });
  };

  return (
    <MahasiswaLayout>
      <main className="svd-container">
        {/* Page Head */}
        <div className="svd-page-head">
          <Link to="/mahasiswa/applications" className="svd-back">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 12H5M11 6l-6 6 6 6"/>
            </svg>
            Kembali ke Permohonan
          </Link>
          <h1 className="svd-page-title">Ajukan Surat Baru</h1>
          <p className="svd-page-sub">
            Ikuti langkah-langkah di bawah ini. Proses pengisian hanya butuh sekitar 3 menit, dan Anda dapat memantau statusnya secara real-time.
          </p>
        </div>

        {/* Wizard Container */}
        <div className="svd-wizard-layout">
          {/* ── Steps Sidebar ── */}
          <aside className="svd-steps" aria-label="Langkah pengajuan">
            <button
              className={`svd-step ${currentStep === 1 ? 'active' : ''} ${currentStep > 1 ? 'done' : ''}`}
              type="button"
              onClick={() => !submittedId && setCurrentStep(1)}
            >
              <span className="svd-step-num">
                {currentStep > 1 ? '✓' : '1'}
              </span>
              <span className="svd-step-body">
                <span className="svd-step-label">Jenis Surat</span>
                <span className="svd-step-hint">Pilih surat yang dibutuhkan</span>
              </span>
            </button>

            <button
              className={`svd-step ${currentStep === 2 ? 'active' : ''} ${currentStep > 2 ? 'done' : ''}`}
              type="button"
              onClick={() => !submittedId && currentStep > 2 && setCurrentStep(2)}
            >
              <span className="svd-step-num">
                {currentStep > 2 ? '✓' : '2'}
              </span>
              <span className="svd-step-body">
                <span className="svd-step-label">Detail Permohonan</span>
                <span className="svd-step-hint">Keperluan & data diri</span>
              </span>
            </button>

            <button
              className={`svd-step ${currentStep === 3 ? 'active' : ''} ${currentStep > 3 ? 'done' : ''}`}
              type="button"
              onClick={() => !submittedId && currentStep > 3 && setCurrentStep(3)}
            >
              <span className="svd-step-num">
                {currentStep > 3 ? '✓' : '3'}
              </span>
              <span className="svd-step-body">
                <span className="svd-step-label">Lampiran</span>
                <span className="svd-step-hint">Dokumen pendukung</span>
              </span>
            </button>

            <button
              className={`svd-step ${currentStep === 4 ? 'active' : ''} ${submittedId ? 'done' : ''}`}
              type="button"
              onClick={() => !submittedId && currentStep === 4 && setCurrentStep(4)}
            >
              <span className="svd-step-num">
                {submittedId ? '✓' : '4'}
              </span>
              <span className="svd-step-body">
                <span className="svd-step-label">Tinjau & Kirim</span>
                <span className="svd-step-hint">Periksa sebelum kirim</span>
              </span>
            </button>
          </aside>

          {/* ── Form Card ── */}
          <div className="svd-card-form">
            {submittedId ? (
              /* Success Screen */
              <div className="svd-success show">
                <div className="svd-success-art">
                  <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 6L9 17l-5-5"/>
                  </svg>
                </div>
                <h2>Permohonan Terkirim</h2>
                <p>Terima kasih! Permohonan Anda sudah kami terima dan masuk ke antrean verifikasi bagian akademik.</p>
                <div className="svd-success-id">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                    <path d="M14 2v6h6"/>
                  </svg>
                  <span>Nomor permohonan: <strong>{submittedId}</strong></span>
                </div>
                <div className="svd-success-actions">
                  <button
                    className="svd-btn svd-btn-outline"
                    onClick={() => navigate('/mahasiswa/applications')}
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>
                    </svg>
                    Lihat Permohonan
                  </button>
                  <button className="svd-btn svd-btn-primary" onClick={handleReset}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                      <path d="M12 5v14M5 12h14"/>
                    </svg>
                    Ajukan Surat Lain
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={(e) => { e.preventDefault(); handleNext(); }} noValidate>
                <div className="svd-card-body">
                  {submitError && (
                    <div className="svd-notice" style={{ background: 'var(--err-soft)', color: 'var(--err)', borderColor: 'var(--err)', marginBottom: '20px' }}>
                      <span>{submitError}</span>
                    </div>
                  )}

                  {/* ═══ STEP 1 — Jenis Surat ═══ */}
                  <div className={`svd-form-step ${currentStep === 1 ? 'active' : ''}`}>
                    <div className="svd-form-head">
                      <h2 className="svd-form-step-title">Pilih jenis surat</h2>
                      <p className="svd-form-step-desc">
                        Tentukan surat apa yang ingin Anda ajukan. Pastikan jenis surat sesuai dengan keperluan Anda.
                      </p>
                    </div>

                    <div className="svd-radio-list">
                      <label
                        className={`svd-radio ${jenisSurat === 'surat_aktif_kuliah' ? 'selected' : ''}`}
                        onClick={() => setJenisSurat('surat_aktif_kuliah')}
                      >
                        <input
                          type="radio"
                          name="letterType"
                          value="surat_aktif_kuliah"
                          checked={jenisSurat === 'surat_aktif_kuliah'}
                          onChange={() => setJenisSurat('surat_aktif_kuliah')}
                        />
                        <span className="svd-radio-check"></span>
                        <span className="svd-radio-ico">
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                            <path d="M14 2v6h6M9 13h6M9 17h4"/>
                          </svg>
                        </span>
                        <span className="svd-radio-body">
                          <span className="svd-radio-title">Surat Aktif Kuliah</span>
                          <span className="svd-radio-desc">
                            Menerangkan bahwa Anda masih aktif sebagai mahasiswa semester berjalan. Digunakan untuk beasiswa, bank, dinas, atau instansi eksternal.
                          </span>
                        </span>
                      </label>

                      <label
                        className={`svd-radio ${jenisSurat === 'skl' ? 'selected' : ''}`}
                        onClick={() => setJenisSurat('skl')}
                      >
                        <input
                          type="radio"
                          name="letterType"
                          value="skl"
                          checked={jenisSurat === 'skl'}
                          onChange={() => setJenisSurat('skl')}
                        />
                        <span className="svd-radio-check"></span>
                        <span className="svd-radio-ico">
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M22 10L12 5 2 10l10 5 10-5z"/><path d="M6 12v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5"/>
                          </svg>
                        </span>
                        <span className="svd-radio-body">
                          <span className="svd-radio-title">Surat Keterangan Lulus (SKL)</span>
                          <span className="svd-radio-desc">
                            Surat keterangan sementara untuk mahasiswa yang telah menyelesaikan yudisium/studi namun ijazah belum terbit. Cocok untuk melamar kerja.
                          </span>
                        </span>
                      </label>
                    </div>
                  </div>

                  {/* ═══ STEP 2 — Detail Permohonan ═══ */}
                  <div className={`svd-form-step ${currentStep === 2 ? 'active' : ''}`}>
                    <div className="svd-form-head">
                      <h2 className="svd-form-step-title">Detail permohonan</h2>
                      <p className="svd-form-step-desc">
                        Berikan informasi yang akurat agar bagian akademik dapat memvalidasi dan memproses permohonan Anda.
                      </p>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px' }}>
                      {activeFields.map((field) => (
                        <div key={field.name} className="svd-field">
                          <label className="svd-label" htmlFor={field.name}>
                            {field.label}
                            {field.required && <span className="req">*</span>}
                          </label>
                          <input
                            id={field.name}
                            name={field.name}
                            type={field.type}
                            className={`svd-input ${errors[field.name] ? 'error' : ''}`}
                            placeholder={field.placeholder}
                            value={formData[field.name] || ''}
                            onChange={handleInputChange}
                          />
                          {errors[field.name] && (
                            <span className="svd-err-msg">{errors[field.name]}</span>
                          )}
                        </div>
                      ))}
                    </div>

                    <div style={{ height: '1px', background: 'var(--line)', margin: '20px 0' }}></div>

                    {/* Additional helpful fields */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px' }}>
                      <div className="svd-field">
                        <label className="svd-label" htmlFor="instansi">Ditujukan kepada / Instansi Penerima (Opsional)</label>
                        <input
                          id="instansi"
                          name="instansi"
                          type="text"
                          className="svd-input"
                          placeholder="Contoh: Bank Indonesia / PT Maju Jaya"
                          value={formData.instansi || ''}
                          onChange={handleInputChange}
                        />
                        <span className="svd-hint">Instansi penerima jika dicantumkan pada surat</span>
                      </div>

                      <div className="svd-field">
                        <label className="svd-label" htmlFor="contact">Nomor WhatsApp Aktif (Opsional)</label>
                        <input
                          id="contact"
                          name="contact"
                          type="tel"
                          className="svd-input"
                          placeholder="Contoh: 0812-3456-7890"
                          value={formData.contact || ''}
                          onChange={handleInputChange}
                        />
                        <span className="svd-hint">Dapat dihubungi jika berkas perlu konfirmasi</span>
                      </div>
                    </div>

                    <div className="svd-field" style={{ marginTop: '16px' }}>
                      <label className="svd-label" htmlFor="notes">Catatan Tambahan (Opsional)</label>
                      <textarea
                        id="notes"
                        name="notes"
                        className="svd-textarea"
                        placeholder="Tuliskan keterangan khusus jika instansi Anda meminta format atau lampiran spesifik."
                        value={formData.notes || ''}
                        onChange={handleInputChange}
                      ></textarea>
                    </div>
                  </div>

                  {/* ═══ STEP 3 — Lampiran ═══ */}
                  <div className={`svd-form-step ${currentStep === 3 ? 'active' : ''}`}>
                    <div className="svd-form-head">
                      <h2 className="svd-form-step-title">Lampiran dokumen</h2>
                      <p className="svd-form-step-desc">
                        Unggah dokumen pendukung seperti KRS, KHS, atau bukti pembayaran jika dipersyaratkan.
                      </p>
                    </div>

                    <label
                      className={`svd-drop ${isDragOver ? 'dragover' : ''}`}
                      htmlFor="fileInput"
                      onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
                      onDragLeave={() => setIsDragOver(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setIsDragOver(false);
                        if (e.dataTransfer.files) handleFileSelect(e.dataTransfer.files);
                      }}
                    >
                      <span className="svd-drop-ico">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                          <path d="M7 10l5-5 5 5M12 5v13"/>
                        </svg>
                      </span>
                      <span className="svd-drop-title">
                        <em>Pilih file</em> atau tarik ke sini
                      </span>
                      <span className="svd-drop-hint">PDF, JPG, JPEG, atau PNG — maksimal 5 MB per berkas</span>
                      <input
                        type="file"
                        id="fileInput"
                        multiple
                        accept=".pdf,.jpg,.jpeg,.png"
                        style={{ display: 'none' }}
                        onChange={(e) => {
                          if (e.target.files) handleFileSelect(e.target.files);
                        }}
                      />
                    </label>

                    {files.length > 0 && (
                      <div className="svd-files">
                        {files.map((file, idx) => (
                          <div key={idx} className="svd-file">
                            <span className="svd-file-ico">
                              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>
                              </svg>
                            </span>
                            <div className="svd-file-body">
                              <div className="svd-file-name">{file.name}</div>
                              <div className="svd-file-meta">{formatSize(file.size)}</div>
                            </div>
                            <button
                              type="button"
                              className="svd-file-x"
                              onClick={() => removeFile(idx)}
                              aria-label="Hapus file"
                            >
                              ✕
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* ═══ STEP 4 — Tinjau & Kirim ═══ */}
                  <div className={`svd-form-step ${currentStep === 4 ? 'active' : ''}`}>
                    <div className="svd-form-head">
                      <h2 className="svd-form-step-title">Tinjau &amp; kirim</h2>
                      <p className="svd-form-step-desc">
                        Periksa kembali data di bawah ini. Setelah dikirim, permohonan akan langsung masuk ke antrean verifikasi BAAK.
                      </p>
                    </div>

                    <div className="svd-review">
                      {/* Block 1 */}
                      <div className="svd-review-block">
                        <div className="svd-review-head">
                          <span className="svd-review-head-t">Jenis Surat</span>
                          <button type="button" className="svd-review-edit" onClick={() => setCurrentStep(1)}>
                            Ubah
                          </button>
                        </div>
                        <div className="svd-review-body">
                          <div className="svd-review-row">
                            <span>Jenis Dokumen</span>
                            <span>{jenisSurat === 'skl' ? 'Surat Keterangan Lulus (SKL)' : 'Surat Aktif Kuliah'}</span>
                          </div>
                        </div>
                      </div>

                      {/* Block 2 */}
                      <div className="svd-review-block">
                        <div className="svd-review-head">
                          <span className="svd-review-head-t">Detail Permohonan</span>
                          <button type="button" className="svd-review-edit" onClick={() => setCurrentStep(2)}>
                            Ubah
                          </button>
                        </div>
                        <div className="svd-review-body">
                          {activeFields.map((f) => (
                            <div key={f.name} className="svd-review-row">
                              <span>{f.label}</span>
                              <span>{formData[f.name] || '—'}</span>
                            </div>
                          ))}
                          {formData.instansi && (
                            <div className="svd-review-row">
                              <span>Instansi Penerima</span>
                              <span>{formData.instansi}</span>
                            </div>
                          )}
                          {formData.contact && (
                            <div className="svd-review-row">
                              <span>No. WhatsApp</span>
                              <span>{formData.contact}</span>
                            </div>
                          )}
                          {formData.notes && (
                            <div className="svd-review-row">
                              <span>Catatan Tambahan</span>
                              <span>{formData.notes}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Block 3 */}
                      <div className="svd-review-block">
                        <div className="svd-review-head">
                          <span className="svd-review-head-t">Lampiran Berkas</span>
                          <button type="button" className="svd-review-edit" onClick={() => setCurrentStep(3)}>
                            Ubah
                          </button>
                        </div>
                        <div className="svd-review-body">
                          {files.length === 0 ? (
                            <div style={{ fontSize: '13px', color: 'var(--text-3)' }}>Tidak ada lampiran dokumen</div>
                          ) : (
                            <div className="svd-review-attachments">
                              {files.map((f, i) => (
                                <div key={i} className="svd-review-attach">
                                  <span className="ico">
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>
                                    </svg>
                                  </span>
                                  <span>{f.name} · {formatSize(f.size)}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="svd-notice" style={{ marginTop: '20px' }}>
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="9"/><path d="M12 16v-5M12 8h.01"/>
                      </svg>
                      <span>
                        Dengan mengirim, Anda menyatakan bahwa informasi yang diisi adalah <strong>benar dan dapat dipertanggungjawabkan</strong>. Estimasi penyelesaian: <strong>1–2 hari kerja</strong>.
                      </span>
                    </div>
                  </div>
                </div>

                {/* Card Foot Navigation */}
                <div className="svd-card-foot">
                  <div className="svd-progress-text">
                    Langkah <strong>{currentStep} dari 4</strong>
                  </div>
                  <div className="svd-actions" style={{ flexDirection: 'row' }}>
                    <button
                      type="button"
                      className="svd-btn svd-btn-outline"
                      disabled={currentStep === 1 || loading}
                      onClick={handleBack}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M19 12H5M11 6l-6 6 6 6"/>
                      </svg>
                      Kembali
                    </button>

                    <button
                      type="submit"
                      className="svd-btn svd-btn-primary"
                      disabled={loading}
                    >
                      {currentStep === 4 ? (
                        loading ? (
                          'Mengirim permohonan…'
                        ) : (
                          <>
                            Kirim Permohonan
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"/>
                            </svg>
                          </>
                        )
                      ) : (
                        <>
                          Lanjut
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M5 12h14M13 6l6 6-6 6"/>
                          </svg>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        </div>
      </main>
    </MahasiswaLayout>
  );
}
