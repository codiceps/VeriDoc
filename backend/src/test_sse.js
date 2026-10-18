const http = require('http');

async function run() {
  console.log('Logging in as BAAK...');
  const resBaak = await fetch('http://localhost:3001/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'baak@test.com', password: 'password123' })
  });
  const dataBaak = await resBaak.json();
  const baakToken = dataBaak.data.accessToken;

  console.log('Fetching stream token for BAAK...');
  const resStream = await fetch('http://localhost:3001/api/notifications/stream-token', {
    headers: { 'Authorization': `Bearer ${baakToken}` }
  });
  const dataStream = await resStream.json();
  const streamToken = dataStream.data.token;

  console.log('Connecting to SSE with token:', streamToken.substring(0, 10) + '...');
  
  http.get(`http://localhost:3001/api/notifications/stream?token=${streamToken}`, (res) => {
    console.log('SSE connection opened.');
    
    res.on('data', async (chunk) => {
      const dataStr = chunk.toString();
      console.log('--- EVENT RECEIVED BY BAAK ---');
      console.log(dataStr);
      console.log('------------------------------');
      
      if (dataStr.includes('status_change')) {
        console.log('Test successful! Closing connection.');
        process.exit(0);
      }
    });

    // Wait a bit to ensure connection is registered, then create document
    setTimeout(async () => {
      console.log('Logging in as Mahasiswa...');
      const resMhs = await fetch('http://localhost:3001/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'mahasiswa@test.com', password: 'password123' })
      });
      const dataMhs = await resMhs.json();
      const mhsToken = dataMhs.data.accessToken;

      console.log('Mahasiswa creating a document...');
      await fetch('http://localhost:3001/api/applications', {
        method: 'POST',
        headers: { 
          'Authorization': `Bearer ${mhsToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          jenis_surat: 'surat_aktif_kuliah',
          data_fields: { 
            nama_lengkap: 'Test Mhs', 
            nim: '123',
            program_studi: 'Informatika',
            semester: '6',
            tahun_akademik: '2023/2024',
            tujuan: 'Beasiswa'
          }
        })
      });
    }, 1000);
  });
}

run();
