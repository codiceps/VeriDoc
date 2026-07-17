async function main() {
  const baseURL = 'http://localhost:3001/api';

  console.log('1. Login as mahasiswa@test.com...');
  const res1 = await fetch(`${baseURL}/auth/login`, { 
    method: 'POST', 
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'mahasiswa@test.com', password: 'password123' })
  });
  const data1 = await res1.json();
  const token1 = data1.data.accessToken;

  console.log('2. Fetching documents for mahasiswa...');
  const docRes = await fetch(`${baseURL}/applications`, { 
    headers: { Authorization: `Bearer ${token1}` } 
  });
  const docData = await docRes.json();
  const docs = docData.data.documents;
  
  if (docs.length === 0) {
    console.log('No documents found for mahasiswa@test.com! Please create one first.');
    return;
  }
  
  const docId = docs[0].id;
  console.log(`-> Found document: ${docId}`);

  console.log('3. Login as mahasiswa2@test.com...');
  const res2 = await fetch(`${baseURL}/auth/login`, { 
    method: 'POST', 
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'mahasiswa2@test.com', password: 'password123' })
  });
  const data2 = await res2.json();
  const token2 = data2.data.accessToken;

  console.log(`4. Attempting to fetch document ${docId} using mahasiswa2's token...`);
  const detailRes = await fetch(`${baseURL}/applications/${docId}`, { 
    headers: { Authorization: `Bearer ${token2}` } 
  });
  
  if (detailRes.status === 403) {
    console.log('✅ SUCCESS: server returned 403 Forbidden. Ownership check WORKS.');
  } else {
    console.log(`❌ FAIL: Expected 403, but got ${detailRes.status}`);
  }
}

main().catch(console.error);
