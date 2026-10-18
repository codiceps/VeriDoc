const BASE_URL = 'http://localhost:3001/api';

async function login(email, password) {
  const res = await fetch(`${BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  const data = await res.json();
  return data.data.accessToken;
}

async function run() {
  // Test 1: XSS
  const token = await login('mahasiswa@test.com', 'password123');
  console.log('--- TEST XSS ---');
  
  const payload = {
    jenis_surat: 'surat_aktif_kuliah',
    data_fields: {
      nama_lengkap: 'Budi XSS',
      nim: '12345',
      program_studi: 'Teknik Informatika',
      semester: '5',
      tahun_akademik: '2026/2027',
      tujuan: "<script>alert('xss')</script> Keperluan Lomba"
    }
  };
  
  // We need to send FormData because the endpoint uses multer upload.array('syarat')
  // But wait, if we don't send files, it's fine, we can just send fields.
  // Actually, express-validator body() might not work perfectly with FormData unless multer parses it first. Yes, multer parses it.
  
  // To keep it simple, I'll send it via node-fetch FormData.
  // Actually node 18+ has FormData.
  const formData = new FormData();
  formData.append('jenis_surat', payload.jenis_surat);
  formData.append('data_fields', JSON.stringify(payload.data_fields));
  
  const resSubmit = await fetch(`${BASE_URL}/applications`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${token}` },
    body: formData
  });
  const dataSubmit = await resSubmit.json();
  console.log('Submit Result:', dataSubmit.success ? 'Success' : 'Fail', dataSubmit.message);
  
  if (dataSubmit.success) {
    console.log('Sanitized data saved in DB:', dataSubmit.data.data_fields.tujuan);
  }

  // Test 2: Error 500
  console.log('\n--- TEST ERROR 500 STACK TRACE ---');
  const resDev = await fetch(`${BASE_URL}/error`);
  const dataDev = await resDev.json();
  console.log('Error Response Body:', JSON.stringify(dataDev, null, 2));
}

run();
