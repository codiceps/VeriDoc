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
      const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';
      const response = await axios.get(`${apiUrl}/verify/${verifyId}`);
      setResult(response.data.data);
    } catch (err) {
      if (err.response && err.response.status === 404) {
        setError('Dokumen tidak ditemukan atau ID tidak valid.');
      } else if (err.response && err.response.status === 429) {
        setError('Terlalu banyak permintaan. Silakan coba beberapa saat lagi.');
      } else {
        setError('Terjadi kesalahan saat memverifikasi dokumen.');
      }
    } finally {
      setLoading(false);
    }
  };

  const onSubmit = (e) => {
    e.preventDefault();
    if (documentId) {
      navigate(`/verify/${documentId}`);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl w-full space-y-8">
        
        {/* Header Section */}
        <div className="text-center">
          <h2 className="mt-6 text-3xl font-extrabold text-slate-900">
            Verifikasi Dokumen Akademik
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Masukkan ID Dokumen atau scan QR Code pada dokumen fisik untuk memvalidasi keasliannya.
          </p>
        </div>

        {/* Input Form */}
        <form className="mt-8 space-y-6 bg-white p-6 rounded-xl shadow-sm border border-slate-200" onSubmit={onSubmit}>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              id="documentId"
              name="documentId"
              type="text"
              required
              value={documentId}
              onChange={(e) => setDocumentId(e.target.value)}
              className="appearance-none relative block w-full px-4 py-3 border border-slate-300 placeholder-slate-400 text-slate-900 rounded-lg focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
              placeholder="Contoh: 3f8bb043-ea17-44b1-a2a8-f72bbf1de7f9"
            />
            <button
              type="submit"
              disabled={loading}
              className="group relative flex justify-center py-3 px-6 border border-transparent text-sm font-medium rounded-lg text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50"
            >
              {loading ? 'Memverifikasi...' : 'Verifikasi'}
            </button>
          </div>
        </form>

        {/* Error State */}
        {error && (
          <div className="rounded-md bg-red-50 p-4 border border-red-200">
            <div className="flex">
              <div className="ml-3">
                <h3 className="text-sm font-medium text-red-800">Verifikasi Gagal</h3>
                <div className="mt-2 text-sm text-red-700">
                  <p>{error}</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Result State */}
        {result && (
          <div className="bg-white shadow overflow-hidden sm:rounded-lg border border-slate-200">
            <div className={`px-4 py-5 sm:px-6 ${result.verified ? 'bg-green-50 border-b border-green-100' : 'bg-yellow-50 border-b border-yellow-100'}`}>
              <h3 className={`text-lg leading-6 font-medium ${result.verified ? 'text-green-800' : 'text-yellow-800'}`}>
                {result.verified ? '✅ Dokumen Terverifikasi Otentik' : '⚠️ Dokumen Tidak Valid / Bermasalah'}
              </h3>
              <p className={`mt-1 max-w-2xl text-sm ${result.verified ? 'text-green-700' : 'text-yellow-700'}`}>
                {result.message}
              </p>
            </div>
            
            {result.status && result.status !== 'SELESAI' ? (
              <div className="px-4 py-5 sm:px-6 text-sm text-slate-500">
                Dokumen ini masih dalam status: <span className="font-semibold">{result.status}</span>
              </div>
            ) : (
              <div className="border-t border-slate-200">
                <dl>
                  <div className="bg-slate-50 px-4 py-5 sm:grid sm:grid-cols-3 sm:gap-4 sm:px-6 border-b border-slate-200">
                    <dt className="text-sm font-medium text-slate-500">ID Dokumen</dt>
                    <dd className="mt-1 text-sm text-slate-900 sm:mt-0 sm:col-span-2 font-mono text-xs">{result.document_id}</dd>
                  </div>
                  <div className="bg-white px-4 py-5 sm:grid sm:grid-cols-3 sm:gap-4 sm:px-6 border-b border-slate-200">
                    <dt className="text-sm font-medium text-slate-500">Jenis Surat</dt>
                    <dd className="mt-1 text-sm text-slate-900 sm:mt-0 sm:col-span-2 capitalize">{result.jenis_surat?.replace(/_/g, ' ')}</dd>
                  </div>

                  {/* Cryptographic Details */}
                  {result.verification_details && (
                    <div className="bg-slate-50 px-4 py-5 sm:grid sm:grid-cols-3 sm:gap-4 sm:px-6 border-b border-slate-200">
                      <dt className="text-sm font-medium text-slate-500">Integritas Kriptografi</dt>
                      <dd className="mt-1 text-sm text-slate-900 sm:mt-0 sm:col-span-2 space-y-2">
                        <div className="flex items-center gap-2">
                          <span className={result.verification_details.root_hash_match ? "text-green-600" : "text-red-600"}>
                            {result.verification_details.root_hash_match ? "✓" : "✗"}
                          </span>
                          <span>Integritas Root Hash</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={result.verification_details.signature_valid ? "text-green-600" : "text-red-600"}>
                            {result.verification_details.signature_valid ? "✓" : "✗"}
                          </span>
                          <span>Validitas RSA Signature</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={result.verification_details.certificate_status === 'AKTIF' ? "text-green-600" : "text-red-600"}>
                            {result.verification_details.certificate_status === 'AKTIF' ? "✓" : "✗"}
                          </span>
                          <span>Sertifikat Kaprodi ({result.verification_details.certificate_status})</span>
                        </div>
                      </dd>
                    </div>
                  )}

                  {/* Fields verification */}
                  {result.fields && result.fields.length > 0 && (
                    <div className="bg-white px-4 py-5 sm:px-6 border-b border-slate-200">
                      <dt className="text-sm font-medium text-slate-500 mb-4">Verifikasi Data Per-Kolom</dt>
                      <dd className="mt-1 text-sm text-slate-900">
                        <div className="overflow-x-auto">
                          <table className="min-w-full divide-y divide-slate-200 border border-slate-200 rounded-lg">
                            <thead className="bg-slate-50">
                              <tr>
                                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Field</th>
                                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Nilai Data</th>
                                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Status Hash</th>
                              </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-slate-200">
                              {result.fields.map((field, idx) => (
                                <tr key={idx}>
                                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-slate-900 capitalize">
                                    {field.fieldName}
                                  </td>
                                  <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">
                                    {field.value}
                                  </td>
                                  <td className="px-6 py-4 whitespace-nowrap text-sm">
                                    <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                                      field.status === 'VALID' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                                    }`}>
                                      {field.status}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </dd>
                    </div>
                  )}
                  
                  {/* Certificate Info */}
                  {result.certificate_info && result.certificate_info.issued_to && (
                    <div className="bg-slate-50 px-4 py-5 sm:grid sm:grid-cols-3 sm:gap-4 sm:px-6">
                      <dt className="text-sm font-medium text-slate-500">Ditandatangani Oleh</dt>
                      <dd className="mt-1 text-sm text-slate-900 sm:mt-0 sm:col-span-2">
                        <p className="font-semibold">{result.certificate_info.issued_to}</p>
                        <p className="text-xs text-slate-500 mt-1">Issuer: {result.certificate_info.issuer}</p>
                      </dd>
                    </div>
                  )}

                </dl>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
