import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import loginBg from '../assets/login-bg.jpg';
import logoImg from '../assets/VeriDoc2.1.png';

const ROLE_ROUTES = {
  mahasiswa: '/mahasiswa/dashboard',
  baak: '/baak/dashboard',
  kaprodi: '/kaprodi/dashboard',
};

export default function Login() {
  const { login, loading, accessToken } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (accessToken) {
      navigate('/');
    }
  }, [accessToken, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    try {
      const role = await login(email, password);
      navigate(ROLE_ROUTES[role] || '/');
    } catch (err) {
      const msg = err.response?.data?.message || 'Login gagal';
      setError(msg);
    }
  };

  return (
    <div className="split-layout" style={{ position: 'relative' }}>
      {/* Background Image (Extended to full viewport) */}
      <div style={{
        position: 'absolute',
        inset: 0,
        backgroundImage: `url(${loginBg})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        zIndex: 1
      }}></div>

      {/* Multiply Overlay (Extended) */}
      <div style={{
        position: 'absolute',
        inset: 0,
        backgroundColor: 'rgba(26, 86, 219, 0.85)',
        mixBlendMode: 'multiply',
        zIndex: 2
      }}></div>

      {/* Gradient Overlay (Extended) */}
      <div style={{
        position: 'absolute',
        inset: 0,
        background: 'linear-gradient(to top, rgba(26, 86, 219, 0.4) 0%, transparent 100%)',
        zIndex: 3
      }}></div>

      {/* Left Panel - Branding */}
      <div className="split-left" style={{ position: 'relative', zIndex: 10, background: 'transparent' }}>
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          height: '100%',
          justifyContent: 'space-between',
          padding: '4rem'
        }}>
          <div>
            <div style={{
              display: 'flex',
              width: '200px',
              height: '60px',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '2rem',
              background: 'rgba(255, 255, 255, 1)',
              backdropFilter: 'blur(12px)',
              WebkitBackdropFilter: 'blur(12px)',
              borderRadius: '20px',
              padding: '16px 24px',
              boxShadow: '0 4px 30px rgba(0, 0, 0, 0.1)'
            }}>
              <img src={logoImg} alt="VeriDoc" style={{ height: '120px', width: 'auto' }} />
            </div>
            <h1 style={{ fontSize: '3rem', lineHeight: '1.2', marginBottom: '1.5rem', color: 'white' }}>
              Selamat Datang di VeriDoc
            </h1>
            <p style={{ fontSize: '1.25rem', opacity: '0.9', lineHeight: '1.6', maxWidth: '480px', color: 'white' }}>
              Sistem validasi dokumen akademik dengan tanda tangan digital. Ajukan, verifikasi, dan validasi surat akademik dengan aman dan efisien.
            </p>
          </div>
          <div style={{ opacity: '0.7', fontSize: '0.875rem', color: 'white' }}>
            © 2026 Universitas Test. All rights reserved.
          </div>
        </div>
      </div>

      {/* Right Panel - Form (Glassmorphism) */}
      <div className="split-right glass-panel-custom" style={{
        position: 'relative',
        zIndex: 10,
        background: 'rgba(255, 255, 255, 0.1)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        borderLeft: '1px solid rgba(255, 255, 255, 0.2)'
      }}>
        {/* Mobile Logo */}
        <div style={{
          display: 'flex',
          width: 'auto',
          height: '60px',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: '2rem',
          background: 'rgba(255, 255, 255, 1)',
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
          borderRadius: '20px',
          padding: '16px 24px',
          boxShadow: '0 4px 30px rgba(0, 0, 0, 0.1)'
        }} className="lg-hidden-logo">
          <img src={logoImg} alt="VeriDoc" style={{ height: '120px', width: 'auto' }} />
        </div>

        <div className="login-form-container">
          <div style={{ marginBottom: '2.5rem', textAlign: 'left' }}>
            <h2 style={{ fontSize: '1.75rem', marginBottom: '0.5rem', color: 'white' }}>Masuk ke Akun VeriDoc</h2>
            <p style={{ color: 'rgba(255, 255, 255, 0.8)' }}>Masukkan email dan kata sandi Anda</p>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label" style={{ color: 'rgba(255, 255, 255, 0.9)' }}>Email</label>
              <div className="input-icon-wrapper">
                <svg className="input-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: '#4B5563' }}>
                  <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
                  <polyline points="22,6 12,13 2,6"></polyline>
                </svg>
                <input
                  type="email"
                  className="form-control input-with-icon"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="Masukkan email Anda"
                  style={{ backgroundColor: 'rgba(255, 255, 255, 0.95)', color: '#191C1D' }}
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" style={{ color: 'rgba(255, 255, 255, 0.9)' }}>Kata Sandi</label>
              <div className="input-icon-wrapper">
                <svg className="input-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: '#4B5563' }}>
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
                  <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
                </svg>
                <input
                  type={showPassword ? "text" : "password"}
                  className="form-control input-with-icon"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder="••••••••"
                  style={{ backgroundColor: 'rgba(255, 255, 255, 0.95)', color: '#191C1D' }}
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
                  style={{ color: '#4B5563' }}
                >
                  {showPassword ? (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                      <line x1="1" y1="1" x2="23" y2="23"></line>
                    </svg>
                  ) : (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                      <circle cx="12" cy="12" r="3"></circle>
                    </svg>
                  )}
                </button>
              </div>
            </div>

            {error && <div className="alert alert-danger">{error}</div>}

            <div style={{ marginTop: '2rem' }}>
              <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%', padding: '0.875rem' }}>
                {loading ? 'Memproses...' : 'Masuk'}
              </button>
            </div>
          </form>

          <div style={{ marginTop: '2.5rem', color: 'rgba(255, 255, 255, 0.8)' }}>
            Belum punya akun? <a href="#" style={{ color: '#93C5FD', fontWeight: '500' }}>Hubungi Admin Tata Usaha</a>
          </div>
        </div>
      </div>

      <style>{`
        /* Desktop size settings (dipindahkan dari inline style agar responsif) */
        .glass-panel-custom {
          border-radius: 48px;
          width: 100%;
          max-width: 30%;
          height: 100%;
          max-height: 90%;
          margin: 10rem;
        }

        @media (min-width: 1024px) {
          .lg-hidden-logo {
            display: none !important;
          }
        }

        /* Mobile overrides to fix layout (supaya rapih di HP) */
        @media (max-width: 1024px) {
          .glass-panel-custom {
            max-width: 90%;
            height: auto;
            max-height: none;
            margin: 2rem auto;
            border-radius: 24px;
            padding: 1rem;
          }
        }
      `}</style>
    </div>
  );
}
