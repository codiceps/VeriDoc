const token = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjI5NTgyY2RjLWEzZWQtNDRlMS05NjA3LTJjYTMxMWYyMTE2MyIsImVtYWlsIjoibWFoYXNpc3dhQHRlc3QuY29tIiwicm9sZSI6Im1haGFzaXN3YSIsInRva2VuX3ZlcnNpb24iOjEwLCJpYXQiOjE3ODQzOTQyODYsImV4cCI6MTc4NDM5NTE4Nn0.nW1MztcXmy3W4a0K6Gyy0Icyoq_f7DolnmvwtfCN6f0';
const docId = '96f86b45-dc32-46e0-8c79-75082489ea6c';

async function run() {
  console.log('Downloading document...');
  const resDl = await fetch(`http://localhost:3001/api/applications/${docId}/download`, {
    headers: { 'Authorization': `Bearer ${token}` }
  });
  console.log('Download status:', resDl.status);
  
  console.log('Logging out...');
  const resLogout = await fetch('http://localhost:3001/api/auth/logout', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${token}` }
  });
  console.log('Logout status:', resLogout.status);
}

run();
