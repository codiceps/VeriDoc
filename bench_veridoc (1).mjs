// Benchmark performa VeriDoc untuk Tabel 6 artikel (30 percobaan per operasi).
// Jalankan: node bench_veridoc.mjs   (butuh Node 18+ dan server VeriDoc yang sedang berjalan)
import crypto from 'node:crypto';
import fs from 'node:fs';
import { performance } from 'node:perf_hooks';

// ======================= ISI BAGIAN INI SESUAI PROYEKMU =======================
const CFG = {
  BASE_URL: 'http://localhost:3001',
  RUNS: 30,
  WARMUP: 5,
  LOGIN_PATH: '/api/auth/login',          // endpoint login
  TOKEN_FIELD: 'accessToken',             // nama field access token pada respons login (res.data.accessToken)
  ACCOUNTS: {
    mahasiswa: { email: 'mahasiswa@test.com', password: 'password123' },
    baak:      { email: 'baak@test.com', password: 'password123' },
    kaprodi:   { email: 'kaprodi@test.com', password: 'password123' },
  },
  // Untuk uji verifikasi publik: ID dokumen yang SUDAH terbit
  VERIFY_URL: (id) => `/api/verify/${id}`,
  VERIFY_DOC_ID: '903c00aa-73f9-44d5-b970-f9d7e2f9dad3',
  // Untuk uji penerbitan: tiga langkah. Yang diukur hanya langkah approve (tanda tangan + PDF + QR).
  // method: POST / PUT / PATCH sesuai yang terlihat di tab Network. body: isi 'Payload' bila ada (mis. PIN kunci privat).
  SUBMIT:  { method: 'POST', path: '/api/applications', body: {
    jenis_surat: 'surat_aktif_kuliah',
    data_fields: {
      nama_lengkap: 'Mahasiswa Benchmark Jurnal',
      nim: '210101001',
      program_studi: 'Teknik Informatika',
      semester: '6',
      tahun_akademik: '2025/2026',
      tujuan: 'Keperluan Publikasi Ilmiah & Evaluasi Performa',
    },
  } },
  FORWARD: { method: 'POST', path: (id) => `/api/baak/applications/${id}/verify`, body: { action: 'forward' } },
  APPROVE: { method: 'POST', path: (id) => `/api/kaprodi/applications/${id}/approve`, body: {} },
  DOC_ID_FIELD: 'id',                     // field ID dokumen pada respons pengajuan
};
// ==============================================================================

const stats = (xs) => {
  const n = xs.length, mean = xs.reduce((a, b) => a + b, 0) / n;
  const sd = Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1 || 1));
  return { n, mean, min: Math.min(...xs), max: Math.max(...xs), sd };
};
const fmt = (s) => ({ n: s.n, rata2: +s.mean.toFixed(2), min: +s.min.toFixed(2), maks: +s.max.toFixed(2), sd: +s.sd.toFixed(2) });

async function timeIt(fn, runs, warmup) {
  for (let i = 0; i < warmup; i++) await fn();
  const t = [];
  for (let i = 0; i < runs; i++) { const a = performance.now(); await fn(); t.push(performance.now() - a); }
  return stats(t);
}

async function api(method, path, token, body) {
  const res = await fetch(CFG.BASE_URL + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${await res.text()}`);
  return res.json().catch(() => ({}));
}
const login = async (who) => {
  const res = await api('POST', CFG.LOGIN_PATH, null, CFG.ACCOUNTS[who]);
  return res?.data?.[CFG.TOKEN_FIELD];
};

const results = {};

// 1) Hash tiap isian + root hash (primitif, 8 isian contoh)
{
  const fields = Array.from({ length: 8 }, (_, i) => `isian-${i}-` + 'x'.repeat(40));
  results['Hash tiap isian dan root hash'] = fmt(await timeIt(() => {
    const hs = fields.map((f) => crypto.createHash('sha256').update(f).digest());
    crypto.createHash('sha256').update(Buffer.concat(hs)).digest('hex');
  }, CFG.RUNS, CFG.WARMUP));
}

// 2) Penandatanganan RSA-2048 (primitif) + verifikasi (primitif)
{
  const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const data = crypto.createHash('sha256').update('root-hash-contoh').digest();
  let sig;
  results['Penandatanganan RSA-2048'] = fmt(await timeIt(() => {
    sig = crypto.sign('sha256', data, privateKey);
  }, CFG.RUNS, CFG.WARMUP));
  results['Verifikasi tanda tangan RSA-2048 (primitif)'] = fmt(await timeIt(() => {
    crypto.verify('sha256', data, publicKey, sig);
  }, CFG.RUNS, CFG.WARMUP));
}

// 3) Verifikasi publik end-to-end (HTTP ke server lokal)
if (CFG.VERIFY_DOC_ID !== 'ISI') {
  results['Verifikasi publik (menyeluruh)'] = fmt(await timeIt(
    () => api('GET', CFG.VERIFY_URL(CFG.VERIFY_DOC_ID)), CFG.RUNS, CFG.WARMUP));
} else console.warn('Lewati verifikasi publik: isi VERIFY_DOC_ID.');

// 4) Penerbitan end-to-end: ukur hanya langkah approve Kaprodi
if (CFG.ACCOUNTS.kaprodi.email !== 'ISI') {
  const [tm, tb, tk] = [await login('mahasiswa'), await login('baak'), await login('kaprodi')];
  const t = [];
  for (let i = 0; i < CFG.RUNS + CFG.WARMUP; i++) {
    const doc = await api(CFG.SUBMIT.method, CFG.SUBMIT.path, tm, CFG.SUBMIT.body);
    const id = (doc?.data || doc)[CFG.DOC_ID_FIELD]; // respons API dibungkus { success, data: { id, ... } }
    await api(CFG.FORWARD.method, CFG.FORWARD.path(id), tb, CFG.FORWARD.body);
    const a = performance.now();
    await api(CFG.APPROVE.method, CFG.APPROVE.path(id), tk, CFG.APPROVE.body);
    const dt = performance.now() - a;
    if (i >= CFG.WARMUP) t.push(dt);
  }
  results['Penerbitan PDF ber-QR (menyeluruh)'] = fmt(stats(t));
} else console.warn('Lewati penerbitan: isi akun dan endpoint.');

console.table(results);
const md = ['| Operasi | n | Rata-rata (ms) | Min–maks (ms) | SD (ms) |', '|---|---|---|---|---|',
  ...Object.entries(results).map(([k, v]) => `| ${k} | ${v.n} | ${v.rata2} | ${v.min}–${v.maks} | ${v.sd} |`)].join('\n');
fs.writeFileSync('hasil_benchmark.md', md + '\n');
fs.writeFileSync('hasil_benchmark.json', JSON.stringify(results, null, 2));
console.log('\nTersimpan: hasil_benchmark.md dan hasil_benchmark.json');
