async function main() {
  const baseURL = 'http://localhost:3001';
  
  // Login as mahasiswa
  const resMhs = await fetch(baseURL + '/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'mahasiswa@test.com', password: 'password123' })
  });
  const dataMhs = await resMhs.json();
  const tokenMhs = dataMhs.data.token;

  // Fetch baak applications
  const checkMhs = await fetch(baseURL + '/api/baak/applications', {
    headers: { 'Authorization': 'Bearer ' + tokenMhs }
  });
  console.log('Mahasiswa access to /api/baak/applications -> Status:', checkMhs.status);
  if(checkMhs.status === 403) console.log('? Berhasil diblokir (403)');

  // Login as kaprodi (we don't have kaprodi yet... wait, do we?)
  // Let me check if kaprodi exists. We didn't seed kaprodi.
  // I will seed kaprodi using prisma manually for this test if it doesn't exist.
}
main();
