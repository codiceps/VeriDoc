import { useEffect, useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import api from '../services/api';
import MahasiswaLayout from '../components/MahasiswaLayout';

const JENIS_SURAT_LABEL = {
  surat_aktif_kuliah: 'Surat Aktif Kuliah',
  skl: 'Surat Keterangan Lulus (SKL)',
};

const STATUS_LABEL = {
  PENDING_VERIFIKASI: 'Menunggu',
  PENDING_TTD: 'Diproses',
  SELESAI: 'Selesai',
  DITOLAK: 'Ditolak',
};

const STATUS_CLASS = {
  PENDING_VERIFIKASI: 'wait',
  PENDING_TTD: 'process pulse',
  SELESAI: 'done',
  DITOLAK: 'reject',
};

export default function DashboardMahasiswa() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { lastUpdate } = useNotifications();

  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [clock, setClock] = useState('');
  const [todayStr, setTodayStr] = useState('');
  const [guideModal, setGuideModal] = useState(false);
  const [termsModal, setTermsModal] = useState(false);
  const [contactModal, setContactModal] = useState(false);

  // ── Fetch Documents ──
  useEffect(() => {
    let isMounted = true;
    const fetchDocs = async () => {
      try {
        setLoading(true);
        const res = await api.get('/applications');
        if (isMounted) {
          setDocuments(res.data.data.documents || []);
        }
      } catch (err) {
        console.error('Failed to load applications:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    fetchDocs();
    return () => {
      isMounted = false;
    };
  }, [lastUpdate]);

  // ── Stats calculation ──
  const stats = useMemo(() => {
    const total = documents.length;
    let wait = 0;
    let done = 0;
    let reject = 0;
    documents.forEach((d) => {
      if (d.status === 'PENDING_VERIFIKASI' || d.status === 'PENDING_TTD') wait++;
      else if (d.status === 'SELESAI') done++;
      else if (d.status === 'DITOLAK') reject++;
    });
    return { total, wait, done, reject };
  }, [documents]);

  // ── Clock & Operating Hours ──
  const pad = (n) => String(n).padStart(2, '0');
  const [isOpen, setIsOpen] = useState(false);
  const [dayProgress, setDayProgress] = useState(0);

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const h = now.getHours();
      const m = now.getMinutes();
      const s = now.getSeconds();
      setClock(`${pad(h)}:${pad(m)}:${pad(s)} WIB`);
      setTodayStr(
        now.toLocaleDateString('id-ID', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })
      );

      const day = now.getDay();
      const weekday = day >= 1 && day <= 5;
      const open = weekday && h >= 8 && h < 16;
      setIsOpen(open);

      if (weekday) {
        const curMin = h * 60 + m;
        const totalMin = 8 * 60; // 08:00 to 16:00
        const pct = Math.min(100, Math.max(0, ((curMin - 8 * 60) / totalMin) * 100));
        setDayProgress(pct);
      } else {
        setDayProgress(0);
      }
    };
    updateTime();
    const timer = setInterval(updateTime, 1000);
    return () => clearInterval(timer);
  }, []);

  // ── Greeting text ──
  const greeting = useMemo(() => {
    const h = new Date().getHours();
    if (h < 11) return 'Selamat pagi';
    if (h < 15) return 'Selamat siang';
    if (h < 18) return 'Selamat sore';
    return 'Selamat malam';
  }, []);

  // ── Animated QR Generation & Pulsing ──
  const QR_PHRASES = [
    'QR untuk validasi keaslian',
    'Memverifikasi tanda tangan digital…',
    'Tanda tangan cocok ✓',
    'QR untuk validasi keaslian',
  ];
  const [phraseIdx, setPhraseIdx] = useState(0);
  const [pulsingCells, setPulsingCells] = useState(new Set());

  // Generate 13x13 QR matrix cells
  const qrCells = useMemo(() => {
    const N = 13;
    let seed = 20240611;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    const finder = (r, c) => {
      const inTL = r < 4 && c < 4;
      const inTR = r < 4 && c >= N - 4;
      const inBL = r >= N - 4 && c < 4;
      if (!inTL && !inTR && !inBL) return null;
      const rr = inTL ? r : inTR ? r : r - (N - 4);
      const cc = inTL ? c : inTR ? c - (N - 4) : c;
      const ring = rr === 0 || rr === 3 || cc === 0 || cc === 3;
      const core = (rr === 1 || rr === 2) && (cc === 1 || cc === 2);
      return ring || core;
    };

    const cells = [];
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const f = finder(r, c);
        const on = f === null ? rnd() > 0.52 : f;
        cells.push({ id: `${r}-${c}`, on });
      }
    }
    return cells;
  }, []);

  useEffect(() => {
    const onCells = qrCells.filter((c) => c.on).map((c) => c.id);
    if (!onCells.length) return;

    const pulseInterval = setInterval(() => {
      const count = 3 + Math.floor(Math.random() * 3);
      const picked = new Set();
      for (let i = 0; i < count; i++) {
        picked.add(onCells[Math.floor(Math.random() * onCells.length)]);
      }
      setPulsingCells(picked);
      setTimeout(() => setPulsingCells(new Set()), 750);
    }, 1200);

    const phraseInterval = setInterval(() => {
      setPhraseIdx((prev) => (prev + 1) % QR_PHRASES.length);
    }, 3400);

    return () => {
      clearInterval(pulseInterval);
      clearInterval(phraseInterval);
    };
  }, [qrCells]);

  // ── Onboarding / Readiness ──
  const onboardingSteps = useMemo(() => {
    const hasApplied = documents.length > 0;
    const hasDownloaded = documents.some((d) => d.status === 'SELESAI');
    return [
      { id: 1, label: 'Lengkapi data profil', done: true },
      { id: 2, label: 'Verifikasi email kampus', done: true },
      { id: 3, label: 'Ajukan surat pertama', done: hasApplied, current: !hasApplied },
      { id: 4, label: 'Unduh dokumen PDF', done: hasDownloaded, current: hasApplied && !hasDownloaded },
    ];
  }, [documents]);

  const completedSteps = onboardingSteps.filter((s) => s.done).length;
  const onboardingPct = Math.round((completedSteps / 4) * 100);
  const ringCircumference = 2 * Math.PI * 22; // r=22
  const ringOffset = ringCircumference * (1 - onboardingPct / 100);

  // ── Recent Applications ──
  const recentDocs = useMemo(() => {
    return documents.slice(0, 3);
  }, [documents]);

  return (
    <MahasiswaLayout>
      <main className="svd-container">
        {/* ══ Hero ══ */}
        <section className="svd-hero svd-reveal" style={{ '--d': '.02s' }}>
          <div className="svd-hero-content">
            <div className="svd-eyebrow">
              <span className="svd-dot"></span>
              Layanan Akademik
              <span style={{ color: 'var(--text-3)' }}>•</span>
              <span>{todayStr || 'Memuat tanggal…'}</span>
            </div>
            <h1>
              {greeting}, <em>{user?.name || 'Mahasiswa'}</em>
            </h1>
            <p>
              Ajukan Surat Aktif Kuliah atau SKL, pantau statusnya secara real-time, dan unduh dokumen digital bertanda tangan — semuanya dari satu tempat.
            </p>
            <div className="svd-hero-actions">
              <Link to="/mahasiswa/applications/new" className="svd-btn svd-btn-primary">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                  <path d="M12 5v14M5 12h14"/>
                </svg>
                Ajukan Surat Baru
              </Link>
              <Link to="/mahasiswa/applications" className="svd-btn svd-btn-outline">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="7"/><path d="M20 20l-3.2-3.2"/>
                </svg>
                Lacak Permohonan
              </Link>
            </div>
          </div>

          {/* Animated QR Visual */}
          <div className="svd-hero-art" aria-hidden="true">
            <div className="svd-hero-art-top">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/>
              </svg>
              Dokumen Terverifikasi
              <span className="svd-live-dot"></span>
            </div>
            <div className="svd-qr">
              <div className="svd-qr-frame"><span></span></div>
              <div className="svd-qr-scan"></div>
              {qrCells.map((c) => (
                <i
                  key={c.id}
                  className={`${c.on ? 'on' : ''} ${pulsingCells.has(c.id) ? 'pulse' : ''}`}
                ></i>
              ))}
            </div>
            <div className={`svd-hero-art-foot ${phraseIdx !== 0 ? 'syncing' : ''}`}>
              {QR_PHRASES[phraseIdx]}
            </div>
          </div>
        </section>

        {/* ══ Stats Cards ══ */}
        <section className="svd-stats">
          <article className="svd-stat svd-reveal" style={{ '--d': '.06s' }}>
            <div className="svd-stat-top">
              <div className="svd-stat-ico">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                  <path d="M14 2v6h6M9 13h6M9 17h4"/>
                </svg>
              </div>
              <span className="svd-stat-lbl-top">Semua</span>
            </div>
            <div className="svd-stat-num">{stats.total}</div>
            <div className="svd-stat-lbl">Total Permohonan</div>
          </article>

          <article className="svd-stat svd-reveal" style={{ '--d': '.10s' }}>
            <div className="svd-stat-top">
              <div className="svd-stat-ico">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 1.9"/>
                </svg>
              </div>
              <span className="svd-stat-lbl-top">Antrian</span>
            </div>
            <div className="svd-stat-num">{stats.wait}</div>
            <div className="svd-stat-lbl">Menunggu Proses</div>
          </article>

          <article className="svd-stat svd-reveal" style={{ '--d': '.14s' }}>
            <div className="svd-stat-top">
              <div className="svd-stat-ico">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 11.1V12a10 10 0 1 1-5.9-9.1"/><path d="M9 11l3 3L22 4"/>
                </svg>
              </div>
              <span className="svd-stat-lbl-top">Terbit</span>
            </div>
            <div className="svd-stat-num">{stats.done}</div>
            <div className="svd-stat-lbl">Selesai / Terbit</div>
          </article>

          <article className="svd-stat svd-reveal" style={{ '--d': '.18s' }}>
            <div className="svd-stat-top">
              <div className="svd-stat-ico">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="9"/><path d="M15 9l-6 6M9 9l6 6"/>
                </svg>
              </div>
              <span className="svd-stat-lbl-top">Revisi</span>
            </div>
            <div className="svd-stat-num">{stats.reject}</div>
            <div className="svd-stat-lbl">Ditolak / Perlu Revisi</div>
          </article>
        </section>

        {/* ══ Two-Column Layout ══ */}
        <div className="svd-layout">
          {/* ── Left Column ── */}
          <div className="svd-col">
            {/* Tindakan Cepat */}
            <section className="svd-reveal" style={{ '--d': '.22s' }}>
              <div className="svd-sec-head">
                <h2 className="svd-sec-title">Tindakan Cepat</h2>
              </div>
              <div className="svd-actions">
                <Link to="/mahasiswa/applications/new?type=surat_aktif_kuliah" className="svd-action">
                  <div className="svd-action-ico">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                      <path d="M14 2v6h6M9 13h6M9 17h4"/>
                    </svg>
                  </div>
                  <div className="svd-action-body">
                    <strong>Surat Aktif Kuliah</strong>
                    <span>Untuk beasiswa, bank, dinas, atau instansi eksternal</span>
                  </div>
                  <svg className="svd-action-arrow" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 12h14M13 6l6 6-6 6"/>
                  </svg>
                </Link>

                <Link to="/mahasiswa/applications/new?type=skl" className="svd-action">
                  <div className="svd-action-ico">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M22 10L12 5 2 10l10 5 10-5z"/><path d="M6 12v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5"/>
                    </svg>
                  </div>
                  <div className="svd-action-body">
                    <strong>Surat Keterangan Lulus (SKL)</strong>
                    <span>SKL resmi sementara untuk melamar pekerjaan atau studi lanjut</span>
                  </div>
                  <svg className="svd-action-arrow" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 12h14M13 6l6 6-6 6"/>
                  </svg>
                </Link>

                <Link to="/mahasiswa/applications" className="svd-action">
                  <div className="svd-action-ico">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                      <path d="M7 10l5 5 5-5M12 15V3"/>
                    </svg>
                  </div>
                  <div className="svd-action-body">
                    <strong>Lacak &amp; Unduh Dokumen</strong>
                    <span>Cek progres verifikasi berkas dan unduh PDF yang sudah diterbitkan</span>
                  </div>
                  <svg className="svd-action-arrow" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 12h14M13 6l6 6-6 6"/>
                  </svg>
                </Link>
              </div>
            </section>

            {/* Permohonan Terbaru */}
            <section className="svd-reveal" style={{ '--d': '.28s' }}>
              <div className="svd-sec-head">
                <h2 className="svd-sec-title">Permohonan Terbaru</h2>
                <Link className="svd-sec-link" to="/mahasiswa/applications">
                  Lihat semua
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 12h14M13 6l6 6-6 6"/>
                  </svg>
                </Link>
              </div>

              {loading ? (
                <div className="svd-card" style={{ textAlign: 'center', padding: '32px', color: 'var(--text-3)' }}>
                  Memuat data permohonan…
                </div>
              ) : recentDocs.length === 0 ? (
                <div className="svd-empty">
                  <div className="svd-empty-art">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                      <path d="M14 2v6h6M12 12v6M9 15h6"/>
                    </svg>
                  </div>
                  <h3>Belum ada permohonan</h3>
                  <p>Mulai dengan mengajukan surat pertama Anda. Proses pengisian hanya butuh sekitar 3 menit.</p>
                  <Link to="/mahasiswa/applications/new" className="svd-btn svd-btn-primary svd-btn-sm" style={{ flex: '0 0 auto' }}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                      <path d="M12 5v14M5 12h14"/>
                    </svg>
                    Ajukan Surat Pertama
                  </Link>
                </div>
              ) : (
                <div className="svd-list">
                  {recentDocs.map((doc, idx) => (
                    <article
                      key={doc.id}
                      className="svd-item"
                      style={{ '--d': `${idx * 0.05}s` }}
                      onClick={() => navigate('/mahasiswa/applications')}
                      tabIndex={0}
                      role="button"
                    >
                      <div className="svd-item-main">
                        <div className="svd-item-row1">
                          <span className="svd-item-id">{doc.id.slice(0, 8)}…</span>
                          <span className={`svd-badge ${STATUS_CLASS[doc.status] || 'draft'}`}>
                            <span className="svd-badge-dot"></span>
                            {STATUS_LABEL[doc.status] || doc.status}
                          </span>
                        </div>
                        <div className="svd-item-title">
                          {JENIS_SURAT_LABEL[doc.jenis_surat] || doc.jenis_surat}
                        </div>
                        <div className="svd-item-meta">
                          <span>
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                              <circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 1.9"/>
                            </svg>
                            {new Date(doc.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                          </span>
                          {doc.data_fields?.tujuan && <span>{doc.data_fields.tujuan}</span>}
                        </div>
                      </div>
                      <div className="svd-item-right">
                        <span className="svd-item-arrow">
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M5 12h14M13 6l6 6-6 6"/>
                          </svg>
                        </span>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* ── Right Column ── */}
          <aside className="svd-col">
            {/* Persiapan Akun */}
            <section className="svd-card svd-onboard svd-reveal" style={{ '--d': '.24s' }}>
              <div className="svd-onboard-top">
                <div>
                  <h3>Persiapan Akun</h3>
                  <div className="svd-onboard-sub">
                    {completedSteps} dari 4 langkah selesai
                  </div>
                </div>
                <div className="svd-ring">
                  <svg width="56" height="56" viewBox="0 0 56 56">
                    <circle className="track" cx="28" cy="28" r="22"/>
                    <circle
                      className="prog"
                      cx="28"
                      cy="28"
                      r="22"
                      style={{
                        strokeDasharray: ringCircumference,
                        strokeDashoffset: ringOffset,
                      }}
                    />
                  </svg>
                  <div className="svd-ring-val">{onboardingPct}%</div>
                </div>
              </div>

              <ul className="svd-checklist">
                {onboardingSteps.map((s) => (
                  <li key={s.id} className={s.done ? 'done' : s.current ? 'current' : ''}>
                    <span className="svd-check">
                      {s.done && (
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M20 6L9 17l-5-5"/>
                        </svg>
                      )}
                    </span>
                    <span>{s.label}</span>
                  </li>
                ))}
              </ul>
            </section>

            {/* Layanan Akademik */}
            <section className="svd-card svd-service svd-reveal" style={{ '--d': '.30s' }}>
              <div className="svd-service-row">
                <span className={`svd-pill ${isOpen ? 'open' : 'closed'}`}>
                  <span className="svd-pill-dot"></span>
                  <span>{isOpen ? 'Layanan Buka' : 'Layanan Tutup'}</span>
                </span>
                <span className="svd-clock">{clock || '--:--:-- WIB'}</span>
              </div>

              <h3>Layanan Akademik</h3>
              <p className="svd-service-sub">Senin–Jumat, 08.00–16.00 WIB</p>

              <div className="svd-bar">
                <span style={{ width: `${dayProgress}%` }}></span>
              </div>
              <div className="svd-service-meta">
                <span>Jam operasional</span>
                <strong>{isOpen ? `${Math.round(dayProgress)}% hari kerja` : 'Di luar jam kerja'}</strong>
              </div>

              <div className="svd-service-foot">
                Antrian Anda saat ini <strong>{stats.wait} permohonan</strong> · estimasi penyelesaian{' '}
                <strong>1–2 hari kerja</strong>.
              </div>
            </section>

            {/* Butuh Bantuan */}
            <section className="svd-card svd-reveal" style={{ '--d': '.34s' }}>
              <div className="svd-sec-head" style={{ marginBottom: '4px' }}>
                <h2 className="svd-sec-title">Butuh Bantuan?</h2>
              </div>
              <div className="svd-help">
                <button type="button" onClick={() => setGuideModal(true)}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="9"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2.5-3 4"/><path d="M12 17.5h.01"/>
                  </svg>
                  Panduan pengajuan surat
                  <svg className="go" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M9 18l6-6-6-6"/>
                  </svg>
                </button>
                <button type="button" onClick={() => setContactModal(true)}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 8.6 8.6 0 0 1-3.8-.9L3 21l1.9-5.1A8.4 8.4 0 0 1 12 3.1a8.4 8.4 0 0 1 9 8.4z"/>
                  </svg>
                  Hubungi admin akademik
                  <svg className="go" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M9 18l6-6-6-6"/>
                  </svg>
                </button>
                <button type="button" onClick={() => setTermsModal(true)}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>
                  </svg>
                  Syarat &amp; ketentuan layanan
                  <svg className="go" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M9 18l6-6-6-6"/>
                  </svg>
                </button>
              </div>
            </section>
          </aside>
        </div>
      </main>

      {/* ══ Guide Modal ══ */}
      {guideModal && (
        <div className="svd-modal-overlay" onClick={() => setGuideModal(false)}>
          <div className="svd-modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="svd-modal-head">
              <h3>Panduan Pengajuan Surat</h3>
              <button className="svd-drawer-close" onClick={() => setGuideModal(false)}>✕</button>
            </div>
            <div className="svd-modal-body">
              <p><strong>1. Pilih Jenis Surat:</strong> Pilih antara Surat Aktif Kuliah atau Surat Keterangan Lulus (SKL).</p>
              <p style={{ marginTop: '10px' }}><strong>2. Lengkapi Data:</strong> Isi keperluan pengajuan dan data akademik Anda dengan benar.</p>
              <p style={{ marginTop: '10px' }}><strong>3. Unggah Lampiran:</strong> Sertakan bukti pendukung (KRS/KHS/Bukti Pembayaran) dalam format PDF atau JPG/PNG maks 5MB.</p>
              <p style={{ marginTop: '10px' }}><strong>4. Verifikasi &amp; Tanda Tangan:</strong> Permohonan akan diverifikasi oleh BAAK dan ditandatangani secara digital oleh Kaprodi.</p>
              <p style={{ marginTop: '10px' }}><strong>5. Unduh PDF:</strong> Setelah berstatus Selesai, Anda dapat mengunduh dokumen bertanda tangan dan QR code resmi.</p>
            </div>
            <div className="svd-modal-foot">
              <button className="svd-btn svd-btn-primary" onClick={() => setGuideModal(false)}>Mengerti</button>
            </div>
          </div>
        </div>
      )}

      {/* ══ Contact Modal ══ */}
      {contactModal && (
        <div className="svd-modal-overlay" onClick={() => setContactModal(false)}>
          <div className="svd-modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="svd-modal-head">
              <h3>Kontak Bagian Akademik</h3>
              <button className="svd-drawer-close" onClick={() => setContactModal(false)}>✕</button>
            </div>
            <div className="svd-modal-body">
              <p>Jika Anda mengalami kendala atau membutuhkan percepatan surat resmi, silakan hubungi bagian BAAK:</p>
              <div style={{ background: 'var(--surface-2)', padding: '14px', borderRadius: '8px', marginTop: '12px' }}>
                <p><strong>Email:</strong> akademik@kampus.ac.id</p>
                <p style={{ marginTop: '6px' }}><strong>WhatsApp BAAK:</strong> 0812-9876-5432</p>
                <p style={{ marginTop: '6px' }}><strong>Lokasi Kantor:</strong> Gedung Rektorat Lt. 1, Ruang BAAK</p>
                <p style={{ marginTop: '6px' }}><strong>Jam Pelayanan:</strong> Senin–Jumat, 08.00–16.00 WIB</p>
              </div>
            </div>
            <div className="svd-modal-foot">
              <button className="svd-btn svd-btn-primary" onClick={() => setContactModal(false)}>Tutup</button>
            </div>
          </div>
        </div>
      )}

      {/* ══ Terms Modal ══ */}
      {termsModal && (
        <div className="svd-modal-overlay" onClick={() => setTermsModal(false)}>
          <div className="svd-modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="svd-modal-head">
              <h3>Syarat &amp; Ketentuan Layanan</h3>
              <button className="svd-drawer-close" onClick={() => setTermsModal(false)}>✕</button>
            </div>
            <div className="svd-modal-body">
              <p>1. Dokumen yang diterbitkan melalui sistem VeriDoc adalah dokumen digital resmi yang dilengkapi tanda tangan elektronik dan kode verifikasi QR.</p>
              <p style={{ marginTop: '10px' }}>2. Mahasiswa wajib mengunggah dokumen asli yang sah. Pemalsuan dokumen dapat dikenakan sanksi akademik.</p>
              <p style={{ marginTop: '10px' }}>3. Permohonan diproses dalam 1–2 hari kerja pada jam operasional kampus.</p>
              <p style={{ marginTop: '10px' }}>4. Keabsahan dokumen dapat diperiksa secara publik melalui menu verifikasi QR VeriDoc.</p>
            </div>
            <div className="svd-modal-foot">
              <button className="svd-btn svd-btn-primary" onClick={() => setTermsModal(false)}>Saya Mengerti</button>
            </div>
          </div>
        </div>
      )}
    </MahasiswaLayout>
  );
}
