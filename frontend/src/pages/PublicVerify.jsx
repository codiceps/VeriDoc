import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';

export default function PublicVerify() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [documentId, setDocumentId] = useState(id || '');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('preview'); // 'preview' | 'audit'

  const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';

  useEffect(() => {
    if (id) {
      handleVerify(id);
    }
  }, [id]);

  const handleVerify = async (verifyId) => {
    if (!verifyId) return;
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await axios.get(`${apiUrl}/verify/${verifyId}`);
      setResult(response.data.data);
      // Default to preview tab if verified
      setActiveTab('preview');
    } catch (err) {
      if (err.response && err.response.status === 404) {
        setError('Dokumen tidak ditemukan atau ID dokumen tidak valid.');
      } else if (err.response && err.response.status === 429) {
        setError('Terlalu banyak permintaan verifikasi. Silakan coba beberapa saat lagi.');
      } else {
        setError('Terjadi kesalahan pada sistem saat memverifikasi dokumen.');
      }
    } finally {
      setLoading(false);
    }
  };

  const onSubmit = (e) => {
    e.preventDefault();
    if (documentId.trim()) {
      navigate(`/verify/${documentId.trim()}`);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col items-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl w-full space-y-6">
        
        {/* Header Section */}
        <div className="text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-xs font-semibold tracking-wide uppercase mb-3">
            Portal Verifikasi Publik
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight sm:text-4xl">
            Verifikasi Keaslian Dokumen Akademik
          </h1>
          <p className="mt-2 text-sm sm:text-base text-slate-600 max-w-2xl mx-auto">
            Pindai QR Code pada surat fisik atau masukkan ID Dokumen untuk memverifikasi keabsahan lembar surat, tanda tangan basah, dan integritas kriptografi.
          </p>
        </div>

        {/* Input Form */}
        <form className="bg-white p-4 sm:p-6 rounded-2xl shadow-sm border border-slate-200" onSubmit={onSubmit}>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              id="documentId"
              name="documentId"
              type="text"
              required
              value={documentId}
              onChange={(e) => setDocumentId(e.target.value)}
              className="appearance-none relative block w-full px-4 py-3 border border-slate-300 placeholder-slate-400 text-slate-900 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm font-mono"
              placeholder="Masukkan UUID dokumen (contoh: d3be886f-d6ff-4f94-8217-869cb5ba38a2)"
            />
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center px-6 py-3 border border-transparent text-sm font-semibold rounded-xl text-white bg-blue-600 hover:bg-blue-700 shadow-sm focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 transition-colors"
            >
              {loading ? (
                <span className="inline-flex items-center gap-2">
                  <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
                  </svg>
                  Memverifikasi...
                </span>
              ) : 'Verifikasi'}
            </button>
          </div>
        </form>

        {/* Error State */}
        {error && (
          <div className="rounded-2xl bg-red-50 p-5 border border-red-200 shadow-sm">
            <div className="flex items-start gap-3">
              <span className="text-xl">❌</span>
              <div>
                <h3 className="text-sm font-bold text-red-800">Verifikasi Gagal</h3>
                <p className="mt-1 text-sm text-red-700">{error}</p>
              </div>
            </div>
          </div>
        )}

        {/* Result State */}
        {result && (
          <div className="bg-white shadow-md rounded-2xl border border-slate-200 overflow-hidden">
            
            {/* Verification Status Banner */}
            <div className={`p-6 border-b ${
              result.verified 
                ? 'bg-gradient-to-r from-emerald-50 to-teal-50 border-emerald-200' 
                : 'bg-gradient-to-r from-rose-50 to-amber-50 border-rose-200'
            }`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-2xl flex-shrink-0 ${
                    result.verified ? 'bg-emerald-500 text-white shadow-emerald-200 shadow-lg' : 'bg-rose-500 text-white shadow-rose-200 shadow-lg'
                  }`}>
                    {result.verified ? '✓' : '!'}
                  </div>
                  <div>
                    <h2 className={`text-xl font-bold ${result.verified ? 'text-emerald-900' : 'text-rose-900'}`}>
                      {result.verified ? 'Dokumen Terverifikasi 100% Otentik' : 'Peringatan: Dokumen Tidak Sah / Dimanipulasi'}
                    </h2>
                    <p className={`mt-0.5 text-sm ${result.verified ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {result.message}
                    </p>
                  </div>
                </div>

                {result.verified && (
                  <div className="flex flex-wrap sm:flex-nowrap gap-2">
                    <a
                      href={`${apiUrl}/verify/${result.document_id}/download`}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg shadow-sm transition-colors"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path>
                      </svg>
                      Unduh PDF Resmi
                    </a>
                    <a
                      href={`${apiUrl}/verify/${result.document_id}/pdf`}
                      className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-semibold rounded-lg transition-colors"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Buka Tab Baru ↗
                    </a>
                  </div>
                )}
              </div>
            </div>

            {/* Status non-selesai alert */}
            {result.status && result.status !== 'SELESAI' && (
              <div className="p-4 bg-amber-50 text-amber-800 text-sm border-b border-amber-200">
                Dokumen ini masih dalam proses penanganan dengan status: <span className="font-bold">{result.status}</span>
              </div>
            )}

            {/* Navigation Tabs */}
            <div className="flex border-b border-slate-200 bg-slate-50 px-6 pt-3 gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('preview')}
                className={`pb-3 px-4 text-sm font-semibold border-b-2 transition-all flex items-center gap-2 ${
                  activeTab === 'preview'
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <span>📄</span>
                <span>Tampilan Dokumen Utuh & TTD Basah</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('audit')}
                className={`pb-3 px-4 text-sm font-semibold border-b-2 transition-all flex items-center gap-2 ${
                  activeTab === 'audit'
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <span>🔐</span>
                <span>Rincian Integritas Kriptografi & Data</span>
              </button>
            </div>

            {/* TAB CONTENT 1: FULL DOCUMENT PREVIEW */}
            {activeTab === 'preview' && (
              <div className="p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs text-slate-500 gap-2 pb-2">
                  <div>
                    <span className="font-medium text-slate-700">Jenis Dokumen:</span>{' '}
                    <span className="uppercase font-semibold text-slate-900">{result.jenis_surat?.replace(/_/g, ' ')}</span>
                  </div>
                  <div>
                    <span className="font-medium text-slate-700">ID Terdaftar:</span>{' '}
                    <span className="font-mono text-slate-600">{result.document_id}</span>
                  </div>
                </div>

                {/* PDF Viewer Container */}
                <div className="relative w-full rounded-xl overflow-hidden border border-slate-300 shadow-inner bg-slate-800" style={{ height: '720px' }}>
                  <iframe
                    src={`${apiUrl}/verify/${result.document_id}/pdf#toolbar=1&view=FitH`}
                    title="Pratinjau Dokumen Resmi"
                    className="w-full h-full border-0 bg-white"
                  />
                </div>

                <div className="p-3.5 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-900 flex items-start gap-2.5">
                  <span className="text-base">💡</span>
                  <div>
                    <strong>Panduan Verifikator:</strong> Cocokkan lembar dokumen fisik/cetak yang Anda terima dengan dokumen resmi di atas. Pastikan seluruh isi teks, nomor surat, goresan tanda tangan basah, dan stempel dinas identik 100%.
                  </div>
                </div>
              </div>
            )}

            {/* TAB CONTENT 2: CRYPTOGRAPHIC AUDIT & FIELDS */}
            {activeTab === 'audit' && (
              <div className="divide-y divide-slate-200">
                
                {/* Meta details */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-6 bg-slate-50">
                  <div>
                    <span className="block text-xs font-semibold text-slate-500 uppercase tracking-wider">ID Dokumen</span>
                    <span className="font-mono text-xs text-slate-900 break-all">{result.document_id}</span>
                  </div>
                  <div>
                    <span className="block text-xs font-semibold text-slate-500 uppercase tracking-wider">Pejabat Penandatangan</span>
                    <span className="text-sm font-semibold text-slate-900">{result.certificate_info?.issued_to || '-'}</span>
                    <span className="block text-xs text-slate-500">Penerbit: {result.certificate_info?.issuer}</span>
                  </div>
                </div>

                {/* Cryptographic Badges */}
                {result.verification_details && (
                  <div className="p-6">
                    <h3 className="text-sm font-bold text-slate-900 mb-3 uppercase tracking-wider">
                      Status Lapisan Keamanan Kriptografis
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className={`p-3.5 rounded-xl border ${result.verification_details.root_hash_match ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-900'}`}>
                        <div className="text-lg font-bold">{result.verification_details.root_hash_match ? '✓ VALID' : '✗ RUSAK'}</div>
                        <div className="text-xs mt-1">Integritas Root Hash (SHA-256 Merkle-like)</div>
                      </div>
                      <div className={`p-3.5 rounded-xl border ${result.verification_details.signature_valid ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-900'}`}>
                        <div className="text-lg font-bold">{result.verification_details.signature_valid ? '✓ VALID' : '✗ INVALID'}</div>
                        <div className="text-xs mt-1">Tanda Tangan Digital (RSA-2048 PKI)</div>
                      </div>
                      <div className={`p-3.5 rounded-xl border ${result.verification_details.certificate_status === 'AKTIF' ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-amber-50 border-amber-200 text-amber-900'}`}>
                        <div className="text-lg font-bold">{result.verification_details.certificate_status}</div>
                        <div className="text-xs mt-1">Sertifikat Resmi Pejabat</div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Per-Field Breakdown Table */}
                {result.fields && result.fields.length > 0 && (
                  <div className="p-6">
                    <h3 className="text-sm font-bold text-slate-900 mb-3 uppercase tracking-wider">
                      Audit Integritas Data Per-Kolom (Fine-Grained Tamper Detection)
                    </h3>
                    <div className="overflow-x-auto rounded-xl border border-slate-200 shadow-sm">
                      <table className="min-w-full divide-y divide-slate-200 text-sm">
                        <thead className="bg-slate-50">
                          <tr>
                            <th className="px-5 py-3 text-left font-semibold text-slate-700">Kolom Data</th>
                            <th className="px-5 py-3 text-left font-semibold text-slate-700">Nilai Terdaftar</th>
                            <th className="px-5 py-3 text-left font-semibold text-slate-700">Status Keabsahan</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 bg-white">
                          {result.fields.map((field, idx) => (
                            <tr key={idx} className="hover:bg-slate-50 transition-colors">
                              <td className="px-5 py-3.5 font-medium text-slate-900 capitalize">
                                {field.fieldName.replace(/_/g, ' ')}
                              </td>
                              <td className="px-5 py-3.5 text-slate-600 font-mono text-xs">
                                {field.value}
                              </td>
                              <td className="px-5 py-3.5">
                                <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
                                  field.status === 'VALID' 
                                    ? 'bg-emerald-100 text-emerald-800' 
                                    : 'bg-rose-100 text-rose-800'
                                }`}>
                                  <span>{field.status === 'VALID' ? '●' : '▲'}</span>
                                  <span>{field.status}</span>
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

              </div>
            )}

          </div>
        )}

        {/* Footer info */}
        <div className="text-center text-xs text-slate-500 pt-4">
          Sistem Validasi Dokumen Akademik & Tanda Tangan Digital © {new Date().getFullYear()} VeriDoc.
        </div>

      </div>
    </div>
  );
}
