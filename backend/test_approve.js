const http = require('http');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

function makeRequest(method, path, body = null, token = null) {
  return new Promise((resolve, reject) => {
    const dataString = body ? JSON.stringify(body) : '';
    const headers = {
      'Content-Type': 'application/json',
    };
    if (body) headers['Content-Length'] = Buffer.byteLength(dataString);
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const options = {
      hostname: 'localhost',
      port: 3001,
      path: path,
      method: method,
      headers: headers
    };
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(data) });
        } catch(e) {
          resolve({ status: res.statusCode, data });
        }
      });
    });
    req.on('error', reject);
    if (body) req.write(dataString);
    req.end();
  });
}

async function run() {
  try {
    // 1. Login Kaprodi
    const loginRes = await makeRequest('POST', '/api/auth/login', {
      email: 'kaprodi@test.com',
      password: 'password123'
    });
    
    const token = loginRes.data.data.accessToken;

    // 2. Approve PENDING_TTD document
    const docId = '75c7a0b5-bc15-44af-a61b-664cee6cfb0e';
    console.log(`Approving document: ${docId}`);
    
    const approveRes = await makeRequest('POST', `/api/kaprodi/applications/${docId}/approve`, {}, token);
    console.log('Approve Response:', JSON.stringify(approveRes.data, null, 2));

    // 3. Check Database Signature
    const sig = await prisma.signature.findUnique({
      where: { document_id: docId }
    });
    console.log('\nSignature Record Created:');
    console.log(sig);
    
  } catch (err) {
    console.error('Error:', err);
  } finally {
    await prisma.$disconnect();
  }
}
run();
