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

async function testEndpoint(name, url, method, token, expectedStatus) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  
  const res = await fetch(url, {
    method,
    headers,
    body: method === 'POST' ? JSON.stringify({}) : undefined
  });
  const passed = res.status === expectedStatus;
  console.log(`[${passed ? 'PASS' : 'FAIL'}] ${name} -> Expected: ${expectedStatus}, Got: ${res.status}`);
  if (!passed) {
    console.error(`Failed on ${name} URL: ${url}`);
  }
}

async function run() {
  console.log('Logging in to get tokens...');
  const tokenMhs = await login('mahasiswa@test.com', 'password123');
  const tokenBaak = await login('baak@test.com', 'password123');
  const tokenKaprodi = await login('kaprodi@test.com', 'password123');

  console.log('\n--- Testing BAAK endpoints with Mahasiswa token ---');
  await testEndpoint('GET /baak/applications', `${BASE_URL}/baak/applications`, 'GET', tokenMhs, 403);
  await testEndpoint('POST /baak/applications/1/verify', `${BASE_URL}/baak/applications/1/verify`, 'POST', tokenMhs, 403);

  console.log('\n--- Testing Kaprodi endpoints with Mahasiswa token ---');
  await testEndpoint('GET /kaprodi/applications', `${BASE_URL}/kaprodi/applications`, 'GET', tokenMhs, 403);
  await testEndpoint('POST /kaprodi/applications/1/approve', `${BASE_URL}/kaprodi/applications/1/approve`, 'POST', tokenMhs, 403);

  console.log('\n--- Testing Mahasiswa endpoints with BAAK token ---');
  await testEndpoint('GET /applications', `${BASE_URL}/applications`, 'GET', tokenBaak, 403);
  await testEndpoint('POST /applications', `${BASE_URL}/applications`, 'POST', tokenBaak, 403);

  console.log('\n--- Testing Mahasiswa endpoints with Kaprodi token ---');
  await testEndpoint('GET /applications', `${BASE_URL}/applications`, 'GET', tokenKaprodi, 403);
  await testEndpoint('POST /applications', `${BASE_URL}/applications`, 'POST', tokenKaprodi, 403);

  console.log('\n--- Testing BAAK endpoints with Kaprodi token ---');
  await testEndpoint('GET /baak/applications', `${BASE_URL}/baak/applications`, 'GET', tokenKaprodi, 403);
  await testEndpoint('POST /baak/applications/1/verify', `${BASE_URL}/baak/applications/1/verify`, 'POST', tokenKaprodi, 403);

  console.log('\n--- Testing Kaprodi endpoints with BAAK token ---');
  await testEndpoint('GET /kaprodi/applications', `${BASE_URL}/kaprodi/applications`, 'GET', tokenBaak, 403);
  await testEndpoint('POST /kaprodi/applications/1/approve', `${BASE_URL}/kaprodi/applications/1/approve`, 'POST', tokenBaak, 403);

  console.log('\n--- Testing WITHOUT token (should be 401) ---');
  await testEndpoint('GET /applications', `${BASE_URL}/applications`, 'GET', null, 401);
  await testEndpoint('GET /baak/applications', `${BASE_URL}/baak/applications`, 'GET', null, 401);
  await testEndpoint('GET /kaprodi/applications', `${BASE_URL}/kaprodi/applications`, 'GET', null, 401);
  await testEndpoint('POST /applications', `${BASE_URL}/applications`, 'POST', null, 401);
}

run();
