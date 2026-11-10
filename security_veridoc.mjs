// Pengujian keamanan VeriDoc (K1–K8) untuk Tabel 5 artikel.
// Jalankan: node security_veridoc.mjs            (otomatis penuh)
//           node security_veridoc.mjs --pause    (berhenti setelah tiap manipulasi data agar bisa di-screenshot)
// Butuh Node 19.7+ (fetch + getSetCookie) dan server VeriDoc berjalan. K1/K2/K4 memakai `docker exec ... psql`.
//
// PENTING: K1, K2, K4 MENGUBAH data dokumen uji di basis data lalu memulihkannya. Backup dulu basis data
// (docker exec <db> pg_dump -U <user> <db> > backup.sql) dan pakai dokumen KHUSUS UJI di VERIFY_DOC_ID.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { randomUUID, generateKeyPairSync, createSign, createVerify, createHash } from 'node:crypto';
import readline from 'node:readline/promises';

// ======================= ISI BAGIAN INI SESUAI PROYEKMU =======================
// Nilai yang sama dengan CFG pada bench_veridoc.mjs boleh disalin langsung.
const CFG = {
  BASE_URL: process.env.BASE_URL || 'http://localhost:3001',
  LOGIN_PATH: '/api/auth/login',
  TOKEN_FIELD: 'data.accessToken',            // authController.login -> success(res, { accessToken, ... })
  ACCOUNTS: {
    mahasiswa: { email: 'mahasiswa@test.com', password: 'password123' },
    baak:      { email: 'baak@test.com', password: 'password123' },
    kaprodi:   { email: 'kaprodi@test.com', password: 'password123' },
  },
  // Alur dokumen (sama seperti benchmark)
  SUBMIT:  { method: 'POST', path: '/api/applications', body: {
    jenis_surat: 'surat_aktif_kuliah',
    data_fields: {
      nama_lengkap: 'Mahasiswa Uji Keamanan',
      nim: 'UJIKEAMANAN01',
      program_studi: 'Teknik Informatika',
      semester: '5',
      tahun_akademik: '2025/2026',
      tujuan: 'Pengujian keamanan artikel jurnal',
    },
  } },
  DOC_ID_FIELD: 'data.id',
  FORWARD: { method: 'POST', path: (id) => `/api/baak/applications/${id}/verify`, body: { action: 'forward' } },
  APPROVE: { method: 'POST', path: (id) => `/api/kaprodi/applications/${id}/approve`, body: undefined },

  // Verifikasi publik. isValid(body) harus true HANYA untuk dokumen yang benar-benar valid;
  // sesuaikan dengan bentuk respons endpoint verifikasi (cek tab Response).
  VERIFY_URL: (id) => `/api/verify/${id}`,
  VERIFY_DOC_ID: '24115cc9-81af-4c54-bb78-df7a5de0db42', // dokumen terbit khusus uji (UUID)
  isValid: (b) => b?.success === true && b?.data?.verified === true,

  // K7: refresh token. K7_BUMP: cara menaikkan token_version: 'login' (login ulang) atau 'logout'
  REFRESH: { method: 'POST', path: '/api/auth/refresh' },
  K7_BUMP: 'logout',   // authController: hanya logout yang increment token_version; login tidak
  LOGOUT_PATH: '/api/auth/logout',

  // K8: token aliran SSE (sekali pakai)
  STREAM: {
    tokenMethod: 'GET',   // routes/notifications.js: GET /stream-token
    tokenPath: '/api/notifications/stream-token',
    tokenField: 'data.token',
    url: (t) => `/api/notifications/stream?token=${t}`,
  },

  // K10: validasi rantai sertifikat ke root CA. DOC_ID: dokumen uji TERPISAH yang terbit (SELESAI).
  K10: {
    DOC_ID: '6f386f52-581f-43e5-8c42-347d1b6565ef',
  },
  // K1, K2, K4: manipulasi basis data lewat docker exec psql.
  DB: { container: 'sivaliddoc-db', user: 'postgres', name: 'sivaliddoc' },   // nama kontainer: lihat `docker ps`
  // Tiap skenario: snapshot(id) -> SQL SELECT nilai asli (satu nilai teks);
  // tamper(id) -> SQL pengubah; restore(id, asli) -> SQL pemulih. Ganti tanda 'ISI' dengan tabel/kolom sebenarnya.
  K1: {  // ubah satu isian data surat
    snapshot: (id) => `SELECT data_fields::text FROM documents WHERE id='${id}'`,
    tamper:   (id) => `UPDATE documents SET data_fields = jsonb_set(data_fields, '{tujuan}', '"DIUBAH SAAT UJI"') WHERE id='${id}'`,
    restore:  (id, o) => `UPDATE documents SET data_fields = $q$${o}$q$::jsonb WHERE id='${id}'`,
  },
  K2: {  // ubah tanda tangan
    snapshot: (id) => `SELECT signature_value FROM signatures WHERE document_id='${id}'`,
    tamper:   (id) => `UPDATE signatures SET signature_value = 'AAAA' || substr(signature_value, 5) WHERE document_id='${id}'`,
    restore:  (id, o) => `UPDATE signatures SET signature_value = $q$${o}$q$ WHERE document_id='${id}'`,
  },
  K4: {  // ganti sertifikat dengan sertifikat palsu (bukan dari root CA); buat fake.crt dengan openssl lebih dulu
    FAKE_CERT_FILE: 'fake.crt',
    snapshot: (id) => `SELECT public_key_pem FROM certificates WHERE id=(SELECT certificate_id FROM signatures WHERE document_id='${id}')`,
    tamper:   (id, pem) => `UPDATE certificates SET public_key_pem = $q$${pem}$q$ WHERE id=(SELECT certificate_id FROM signatures WHERE document_id='${id}')`,
    restore:  (id, o) => `UPDATE certificates SET public_key_pem = $q$${o}$q$ WHERE id=(SELECT certificate_id FROM signatures WHERE document_id='${id}')`,
  },
  // K9: path traversal pada unduhan lampiran (GET /api/applications/:id/files/:filename).
  // DOC_ID: dokumen uji TERPISAH yang punya lampiran sah (bukan VERIFY_DOC_ID, tidak perlu terbit).
  K9: {
    DOC_ID: 'd1ae7201-7246-4b00-8b78-8497f9b6be30',
    FILE: '1794110565970-677257386.pdf',   // nama berkas tersimpan yang sah (uploaded_files[].path tanpa awalan 'uploads/')
    TRAVERSAL: ['..%2fpackage.json', '..%2fkeys%2froot_ca.key.enc', '..%2f..%2f..%2fetc%2fpasswd', '%2e%2e%2fpackage.json'],
  },
};
// ==============================================================================

const PAUSE = process.argv.includes('--pause');
const evidence = [];
const results = [];
const redact = (s) => String(s)
  .replace(/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, '<jwt>')        // JWT utuh
  .replace(/eyJ[A-Za-z0-9_-]{10,}/g, '<jwt>');             // JWT terpotong oleh slice(0,160)
const ev = (l) => evidence.push(`[${new Date().toISOString()}] ${redact(l)}`);
const getPath = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
const isTodo = (...xs) => xs.some((x) => String(x).includes('ISI'));
const DENY = [401, 403];

async function http(method, path, { token, body, cookie } = {}) {
  const res = await fetch(CFG.BASE_URL + path, {
    method,
    headers: { 'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(cookie ? { Cookie: cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    redirect: 'manual',
  });
  const text = await res.text();
  let json; try { json = JSON.parse(text); } catch { /* bukan JSON */ }
  ev(`${method} ${path} -> ${res.status} ${text.slice(0, 160).replace(/\s+/g, ' ')}`);
  return { status: res.status, json, text, res };
}

async function login(who) {
  const r = await http('POST', CFG.LOGIN_PATH, { body: CFG.ACCOUNTS[who] });
  if (r.status >= 400) throw new Error(`login ${who} gagal (${r.status})`);
  const token = getPath(r.json, CFG.TOKEN_FIELD);
  if (!token) throw new Error(`TOKEN_FIELD "${CFG.TOKEN_FIELD}" tidak ditemukan pada respons login`);
  const cookie = (r.res.headers.getSetCookie?.() || []).map((c) => c.split(';')[0]).join('; ');
  return { token, cookie };
}

const rec = (kode, skenario, harapan, aktual, hasil) => {
  results.push({ kode, skenario, harapan, aktual, hasil });
  console.log(`${kode}: ${hasil} — ${aktual}`);
};
async function run(kode, skenario, harapan, fn) {
  try { const { aktual, ok } = await fn(); rec(kode, skenario, harapan, aktual, ok === null ? 'Tidak dapat disimpulkan' : ok ? 'Sesuai' : 'Tidak'); }
  catch (e) { rec(kode, skenario, harapan, `Tidak dapat dijalankan: ${e.message}`.slice(0, 160), 'Tidak dapat dijalankan'); }
}
const ask = async (msg) => {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  await rl.question(msg); rl.close();
};
const psql = (sql) => execFileSync('docker',
  ['exec', '-i', CFG.DB.container, 'psql', '-U', CFG.DB.user, '-d', CFG.DB.name, '-At', '-c', sql],
  { encoding: 'utf8' }).trim();
const failed = (r) => r.status >= 400 || !CFG.isValid(r.json);   // verifikasi dianggap gagal/ditolak

async function sseStatus(path) {
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 5000);
  try { const res = await fetch(CFG.BASE_URL + path, { signal: ac.signal, headers: { Accept: 'text/event-stream' } });
    ev(`GET ${path.replace(/token=[^&]+/, 'token=<t>')} -> ${res.status}`); ac.abort(); return res.status; }
  catch (e) { if (e.name === 'AbortError') return 'timeout'; throw e; } finally { clearTimeout(t); }
}

// ------------------------------------------------------------- K1, K2, K4
async function tamperTest(kode, skenario, spec, makePem) {
  const id = CFG.VERIFY_DOC_ID;
  if (isTodo(CFG.DB.container, id, spec.snapshot('x'), spec.tamper('x', 'x'))) throw new Error('belum dikonfigurasi (DB/VERIFY_DOC_ID/SQL masih "ISI")');
  const base = await http('GET', CFG.VERIFY_URL(id));
  if (failed(base)) throw new Error('baseline dokumen uji tidak valid; gunakan dokumen terbit yang valid');
  const orig = psql(spec.snapshot(id));
  if (!orig) throw new Error('snapshot kosong; periksa SQL snapshot');
  let r;
  try {
    psql(spec.tamper(id, makePem ? makePem() : undefined));
    r = await http('GET', CFG.VERIFY_URL(id));
    if (PAUSE) await ask(`[${kode}] Data dimanipulasi. Buka portal verifikasi dan screenshot hasilnya, lalu tekan Enter untuk memulihkan... `);
  } finally {
    psql(spec.restore(id, orig));
    const after = await http('GET', CFG.VERIFY_URL(id));
    ev(`${kode}: pemulihan data -> verifikasi ${failed(after) ? 'MASIH GAGAL (periksa data!)' : 'valid kembali'}`);
    if (failed(after)) console.warn(`PERINGATAN ${kode}: dokumen uji belum pulih. Pulihkan dari backup.`);
  }
  return { aktual: `verifikasi pasca-manipulasi: HTTP ${r.status}, ${failed(r) ? 'ditolak/tidak valid' : 'MASIH VALID'}`, ok: failed(r) };
}

// ---------------------------------------------------------------- jalankan
console.log('Pengujian keamanan VeriDoc\n');
const needLogin = isTodo(CFG.ACCOUNTS.mahasiswa.email, CFG.ACCOUNTS.baak.email);
let docId, tm, tb;

await run('K1', 'Isi data surat diubah; verifikasi harus gagal', 'Verifikasi gagal',
  () => tamperTest('K1', '', CFG.K1));
await run('K2', 'Tanda tangan pada basis data diubah; verifikasi harus gagal', 'Verifikasi gagal',
  () => tamperTest('K2', '', CFG.K2));

await run('K3', 'QR Code dengan ID dokumen yang tidak ada; harus ditolak', 'Ditolak / tidak valid', async () => {
  const r = await http('GET', CFG.VERIFY_URL(randomUUID()));
  return { aktual: `HTTP ${r.status}, ${failed(r) ? 'ditolak/tidak valid' : 'DITERIMA'}`, ok: failed(r) };
});

await run('K4', 'Sertifikat diganti sertifikat yang tidak diterbitkan root CA; harus ditolak', 'Verifikasi gagal',
  () => tamperTest('K4', '', CFG.K4, () => fs.readFileSync(CFG.K4.FAKE_CERT_FILE, 'utf8').trim()));

// Persiapan K5 & K6: mahasiswa mengajukan surat uji
if (!needLogin && !isTodo(JSON.stringify(CFG.SUBMIT.body))) {
  try {
    tm = (await login('mahasiswa')).token; tb = (await login('baak')).token;
    const d = await http(CFG.SUBMIT.method, CFG.SUBMIT.path, { token: tm, body: CFG.SUBMIT.body });
    docId = getPath(d.json, CFG.DOC_ID_FIELD);
    if (!docId) throw new Error('ID dokumen tidak ditemukan pada respons pengajuan');
  } catch (e) { ev(`Persiapan K5/K6 gagal: ${e.message}`); console.warn('Persiapan K5/K6 gagal:', e.message); }
}
const prep = () => { if (!docId) throw new Error('persiapan gagal (akun/payload/endpoint pengajuan)'); };
const denied = (a, r) => ({ aktual: `${a}: HTTP ${r.status}`, ok: DENY.includes(r.status) ? true : r.status === 404 ? null : false });

await run('K5', 'Mahasiswa mengakses endpoint staf atau Kaprodi; harus ditolak', 'HTTP 401/403', async () => {
  prep();
  const f = await http(CFG.FORWARD.method, CFG.FORWARD.path(docId), { token: tm, body: CFG.FORWARD.body });
  const a = await http(CFG.APPROVE.method, CFG.APPROVE.path(docId), { token: tm, body: CFG.APPROVE.body });
  const ok = DENY.includes(f.status) && DENY.includes(a.status);
  const inconclusive = f.status === 404 || a.status === 404;
  return { aktual: `forward HTTP ${f.status}, approve HTTP ${a.status}`, ok: ok ? true : inconclusive ? null : false };
});

await run('K6', 'Staf akademik mencoba menandatangani surat; harus ditolak', 'HTTP 401/403', async () => {
  prep();
  const f = await http(CFG.FORWARD.method, CFG.FORWARD.path(docId), { token: tb, body: CFG.FORWARD.body });
  if (f.status >= 400) throw new Error(`BAAK gagal meneruskan dokumen uji (HTTP ${f.status})`);
  const a = await http(CFG.APPROVE.method, CFG.APPROVE.path(docId), { token: tb, body: CFG.APPROVE.body });
  return denied('approve oleh BAAK', a);
});

await run('K7', 'Refresh token lama dipakai setelah token_version naik; harus ditolak', 'HTTP 401/403', async () => {
  if (needLogin) throw new Error('akun belum dikonfigurasi');
  const first = await login('mahasiswa');
  if (!first.cookie) throw new Error('refresh token cookie tidak ditemukan pada respons login');
  if (CFG.K7_BUMP === 'logout') await http('POST', CFG.LOGOUT_PATH, { token: first.token, cookie: first.cookie });
  const second = await login('mahasiswa');            // login ulang menaikkan token_version (jika demikian rancangannya)
  const oldTry = await http(CFG.REFRESH.method, CFG.REFRESH.path, { cookie: first.cookie });
  const ctrl = await http(CFG.REFRESH.method, CFG.REFRESH.path, { cookie: second.cookie });
  if (ctrl.status !== 200) throw new Error(`kontrol gagal: refresh dengan cookie terbaru HTTP ${ctrl.status}; periksa REFRESH.path`);
  return { aktual: `cookie lama: HTTP ${oldTry.status}; cookie baru (kontrol): HTTP ${ctrl.status}`, ok: DENY.includes(oldTry.status) };
});

await run('K8', 'Token aliran SSE dipakai ulang; harus ditolak', 'Pemakaian kedua ditolak', async () => {
  if (needLogin) throw new Error('akun belum dikonfigurasi');
  const { token } = await login('mahasiswa');
  const t = await http(CFG.STREAM.tokenMethod, CFG.STREAM.tokenPath, { token });
  const st = getPath(t.json, CFG.STREAM.tokenField);
  if (!st) throw new Error(`field token aliran "${CFG.STREAM.tokenField}" tidak ditemukan`);
  const s1 = await sseStatus(CFG.STREAM.url(st));
  const s2 = await sseStatus(CFG.STREAM.url(st));
  if (s1 !== 200) throw new Error(`pemakaian pertama HTTP ${s1}; periksa STREAM.url`);
  return { aktual: `pemakaian ke-1: HTTP ${s1}; ke-2: HTTP ${s2}`, ok: s2 !== 200 };
});

await run('K9', 'Path traversal pada unduhan lampiran; semua varian harus ditolak', 'Semua varian traversal ditolak; lampiran sah tetap 200', async () => {
  if (needLogin) throw new Error('akun belum dikonfigurasi');
  if (isTodo(CFG.K9.DOC_ID, CFG.K9.FILE)) throw new Error('K9 belum dikonfigurasi (K9.DOC_ID / K9.FILE masih "ISI")');
  // Helper khusus: hanya mencatat status HTTP + ukuran, TIDAK isi berkas (bisa sensitif).
  const get = async (fname) => {
    const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 10000);
    try {
      const res = await fetch(`${CFG.BASE_URL}/api/applications/${CFG.K9.DOC_ID}/files/${fname}`, {
        headers: { Authorization: `Bearer ${tm}` }, signal: ac.signal });
      const size = (await res.arrayBuffer()).byteLength;
      ev(`GET /api/applications/${CFG.K9.DOC_ID}/files/${decodeURIComponent(fname)} -> ${res.status} (${size} byte, isi tidak dicatat)`);
      return { status: res.status, size };
    } finally { clearTimeout(t); }
  };
  const tries = [];
  for (const f of CFG.K9.TRAVERSAL) tries.push({ f, ...(await get(f)) });
  const ctl = await get(encodeURIComponent(CFG.K9.FILE));
  if (ctl.status !== 200 || ctl.size <= 0) throw new Error(`kontrol gagal: lampiran sah HTTP ${ctl.status} (${ctl.size} byte); periksa K9.DOC_ID/K9.FILE`);
  const leaked = tries.filter((x) => x.status === 200 && x.size > 0).length;
  return {
    aktual: `traversal ${tries.map((x) => `${decodeURIComponent(x.f)}=${x.status}`).join(', ')}; bocor=${leaked}; kontrol lampiran sah: HTTP ${ctl.status} (${ctl.size} byte)`,
    ok: leaked === 0,
  };
});

await run('K10', 'Kunci publik DAN tanda tangan diganti bersamaan (kunci di luar root CA); rantai harus tertolak', 'Verifikasi gagal (chain_valid=false); dokumen sah tetap valid', async () => {
  if (isTodo(CFG.K10.DOC_ID)) throw new Error('K10 belum dikonfigurasi (K10.DOC_ID masih "ISI")');
  const id = CFG.K10.DOC_ID;
  // Kontrol 1: dokumen sah harus valid sebelum manipulasi
  const base = await http('GET', CFG.VERIFY_URL(id));
  if (!CFG.isValid(base.json)) throw new Error(`kontrol gagal: dokumen uji K10 tidak valid sebelum uji (HTTP ${base.status})`);
  const chainBefore = base.json?.data?.verification_details?.chain_valid;
  if (chainBefore === false) throw new Error('kontrol gagal: chain_valid=false pada dokumen sah SEBELUM manipulasi; perbaikan sudah aktif?');

  // Snapshot: kunci publik sertifikat + tanda tangan dokumen + root_hash
  const certIdSql = `SELECT certificate_id FROM signatures WHERE document_id='${id}'`;
  const pemSql = `SELECT public_key_pem FROM certificates WHERE id=(${certIdSql})`;
  const sigSql = `SELECT signature_value FROM signatures WHERE document_id='${id}'`;
  const rootSql = `SELECT root_hash FROM signatures WHERE document_id='${id}'`;
  if (isTodo(pemSql, sigSql, rootSql)) throw new Error('SQL K10 belum lengkap');
  const origPem = psql(pemSql);
  const origSig = psql(sigSql);
  const rootHash = psql(rootSql);
  if (!origPem || !origSig || !rootHash) throw new Error('snapshot K10 kosong');

  // Di luar sistem: pasangan kunci baru BUKAN dari root CA + tanda tangan root_hash dengannya
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' }, privateKeyEncoding: { type: 'pkcs8', format: 'pem' } });
  const signer = createSign('RSA-SHA256'); signer.update(rootHash);
  const rogueSig = signer.sign(privateKey, 'base64');
  let r;
  try {
    psql(`UPDATE certificates SET public_key_pem = $q$${publicKey}$q$ WHERE id=(${certIdSql})`);
    psql(`UPDATE signatures SET signature_value = '${rogueSig}' WHERE document_id='${id}'`);
    if (PAUSE) await ask(`[K10] Data dimanipulasi. Screenshot hasil verifikasi, lalu tekan Enter untuk memulihkan... `);
    r = await http('GET', CFG.VERIFY_URL(id));
  } finally {
    psql(`UPDATE certificates SET public_key_pem = $q$${origPem}$q$ WHERE id=(${certIdSql})`);
    psql(`UPDATE signatures SET signature_value = '${origSig}' WHERE document_id='${id}'`);
    const after = await http('GET', CFG.VERIFY_URL(id));
    ev(`K10: pemulihan data -> verifikasi ${failed(after) ? 'MASIH GAGAL (periksa data!)' : 'valid kembali'}`);
    if (failed(after)) console.warn('PERINGATAN K10: dokumen uji belum pulih. Pulihkan dari backup.');
  }
  // Kontrol 2: dokumen sah kembali valid setelah pemulihan
  const recov = await http('GET', CFG.VERIFY_URL(id));
  const chainOkAfter = recov.json?.data?.verification_details?.chain_valid;
  if (!CFG.isValid(recov.json)) throw new Error('kontrol gagal: dokumen uji K10 tidak kembali valid setelah pemulihan');
  if (chainOkAfter === false) throw new Error('kontrol gagal: chain_valid=false pada dokumen sah SETELAH pemulihan');
  const cd = r.json?.data?.verification_details;
  return {
    aktual: `pasca-manipulasi: HTTP ${r.status}, ${failed(r) ? 'DITOLAK' : 'MASIH VALID'} (signature_valid=${cd?.signature_valid}, chain_valid=${cd?.chain_valid})`,
    ok: failed(r),
  };
});

// ------------------------------------------------------------------ laporan
results.sort((a, b) => a.kode.localeCompare(b.kode));
console.log(); console.table(results.map(({ kode, aktual, hasil }) => ({ kode, hasil, aktual })));
const md = ['| Kode | Skenario | Hasil aktual | Hasil |', '|---|---|---|---|',
  ...results.map((r) => `| ${r.kode} | ${r.skenario} | ${r.aktual} | ${r.hasil} |`)].join('\n');
fs.writeFileSync('hasil_keamanan.md', md + '\n');
fs.writeFileSync('hasil_keamanan.json', JSON.stringify(results, null, 2));
fs.writeFileSync('bukti_keamanan.txt', evidence.join('\n') + '\n');
console.log('\nTersimpan: hasil_keamanan.md, hasil_keamanan.json, bukti_keamanan.txt (token sudah disamarkan)');
console.log('"Tidak dapat dijalankan/disimpulkan" = masalah konfigurasi, BUKAN hasil keamanan; perbaiki lalu jalankan ulang.');
