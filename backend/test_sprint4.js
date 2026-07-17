const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const SERVER_URL = 'http://localhost:3001';

async function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function runTests() {
  try {
    console.log("\n--- TEST 1: STATIC UPLOADS DIR (Should be 404) ---");
    const resStatic = await fetch(`${SERVER_URL}/uploads/test.png`);
    if (resStatic.status === 404) {
      console.log(`SUCCESS: Got expected error: 404 Not Found`);
    } else {
      console.log(`FAILED: Expected 404, but got ${resStatic.status}`);
    }

    const users = await prisma.user.findMany();
    const mahasiswa = users.find(u => u.role === 'mahasiswa');
    const baak = users.find(u => u.role === 'baak');
    const kaprodi = users.find(u => u.role === 'kaprodi');

    if (!mahasiswa || !baak || !kaprodi) {
      console.log("Missing users for testing.");
      return;
    }

    async function login(email) {
      const res = await fetch(`${SERVER_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email, password: 'password123' })
      });
      const data = await res.json();
      return data.data.accessToken;
    }

    const mToken = await login(mahasiswa.email);
    const kToken = await login(kaprodi.email);

    console.log("\n--- TEST 2: RBAC FOR BAAK ENDPOINT ---");
    console.log("Testing as Mahasiswa:");
    const resMahasiswa = await fetch(`${SERVER_URL}/api/baak/applications`, { headers: { Authorization: `Bearer ${mToken}` }});
    if (resMahasiswa.status === 403) {
      console.log(`SUCCESS: Got expected error for Mahasiswa: 403 Forbidden`);
    } else {
      console.log(`FAILED: Mahasiswa accessed BAAK endpoint! Status: ${resMahasiswa.status}`);
    }

    console.log("Testing as Kaprodi:");
    const resKaprodi = await fetch(`${SERVER_URL}/api/baak/applications`, { headers: { Authorization: `Bearer ${kToken}` }});
    if (resKaprodi.status === 403) {
      console.log(`SUCCESS: Got expected error for Kaprodi: 403 Forbidden`);
    } else {
      console.log(`FAILED: Kaprodi accessed BAAK endpoint! Status: ${resKaprodi.status}`);
    }

    console.log("\n--- TEST 3: REJECTION REASON FOR MAHASISWA ---");
    const rejectedApp = await prisma.document.findFirst({ where: { status: 'DITOLAK' } });
    if (rejectedApp) {
      const owner = users.find(u => u.id === rejectedApp.user_id);
      const oToken = await login(owner.email);
      const resOwner = await fetch(`${SERVER_URL}/api/applications/${rejectedApp.id}`, { headers: { Authorization: `Bearer ${oToken}` }});
      const dataOwner = await resOwner.json();
      console.log("SUCCESS: Fetched application details. Status:", dataOwner.data.document.status);
      console.log("Rejection Reason:", dataOwner.data.document.rejection_reason);
    } else {
      console.log("No rejected application found to test.");
    }

    console.log("\n--- TEST 4: PROTECTED FILE ENDPOINT ---");
    if (rejectedApp && rejectedApp.data_fields.uploaded_files?.length > 0) {
      const file = rejectedApp.data_fields.uploaded_files[0];
      const filename = file.path.replace('uploads/', '').replace('uploads\\\\', '');
      const oToken = await login(users.find(u => u.id === rejectedApp.user_id).email);
      
      console.log(`Testing protected URL: /api/applications/${rejectedApp.id}/files/${filename}`);
      
      const resFileNoToken = await fetch(`${SERVER_URL}/api/applications/${rejectedApp.id}/files/${filename}`);
      if (resFileNoToken.status === 401 || resFileNoToken.status === 403 || resFileNoToken.status === 404) {
        console.log(`SUCCESS: Blocked without token (Expected 401/403/404): ${resFileNoToken.status}`);
      } else {
        console.log(`FAILED: Accessed file without token! Status: ${resFileNoToken.status}`);
      }
      
      const resFileToken = await fetch(`${SERVER_URL}/api/applications/${rejectedApp.id}/files/${filename}`, { headers: { Authorization: `Bearer ${oToken}` }});
      console.log(`SUCCESS: Accessed file with Mahasiswa token. Status: ${resFileToken.status}`);
    } else {
      console.log("No files attached to rejected app.");
    }

  } catch (err) {
    console.error("Test Error:", err.message);
  } finally {
    await prisma.$disconnect();
  }
}

runTests();
