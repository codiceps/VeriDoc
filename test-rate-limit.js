const BASE_URL = 'http://localhost:3001/api';

async function testRateLimit(name, url, method, limit) {
  console.log(`Testing Rate Limit for ${name}... (limit: ${limit})`);
  let hitLimit = false;
  
  for (let i = 1; i <= limit + 2; i++) {
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: method === 'POST' ? JSON.stringify({ email: 'x@x.com', password: 'x' }) : undefined
    });
    
    if (res.status === 429) {
      console.log(`[PASS] ${name} hit rate limit at attempt ${i} (Expected at ${limit + 1})`);
      hitLimit = true;
      break;
    }
  }
  
  if (!hitLimit) {
    console.error(`[FAIL] ${name} did not hit rate limit!`);
  }
}

async function run() {
  await testRateLimit('Login', `${BASE_URL}/auth/login`, 'POST', 10);
  await testRateLimit('Verify', `${BASE_URL}/verify/dummy-id`, 'GET', 30);
}

run();
