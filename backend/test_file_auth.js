const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const SERVER_URL = 'http://localhost:3001';

async function runTests() {
  try {
    const users = await prisma.user.findMany();
    const mahasiswa1 = users.find(u => u.role === 'mahasiswa' && u.email !== 'mahasiswa2@test.com');
    let mahasiswa2 = users.find(u => u.role === 'mahasiswa' && u.email === 'mahasiswa2@test.com');
    const baak = users.find(u => u.role === 'baak');

    if (!mahasiswa2) {
      // Create it if missing
      const bcrypt = require('bcrypt');
      const hash = await bcrypt.hash('password123', 10);
      mahasiswa2 = await prisma.user.create({
        data: {
          name: 'Mahasiswa Dua',
          email: 'mahasiswa2@test.com',
          password: hash,
          role: 'mahasiswa'
        }
      });
      console.log('Created mahasiswa2@test.com');
    }

    if (!mahasiswa1 || !baak) {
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

    const bToken = await login(baak.email);
    const m2Token = await login(mahasiswa2.email);

    // find a document with files owned by mahasiswa1
    const doc = await prisma.document.findFirst({
      where: { user_id: mahasiswa1.id, status: 'DITOLAK' }
    });

    if (!doc || !doc.data_fields.uploaded_files || doc.data_fields.uploaded_files.length === 0) {
       console.log("No document with files found for mahasiswa1.");
       return;
    }

    const file = doc.data_fields.uploaded_files[0];
    const filename = file.path.replace('uploads/', '').replace('uploads\\\\', '');
    const url = `${SERVER_URL}/api/applications/${doc.id}/files/${filename}`;

    console.log(`\n--- TEST 1: BAAK Accessing file ---`);
    const resBaak = await fetch(url, { headers: { Authorization: `Bearer ${bToken}` }});
    if (resBaak.status === 200) {
      console.log(`SUCCESS: BAAK accessed the file successfully (Status 200)`);
    } else {
      console.log(`FAILED: BAAK got status ${resBaak.status}`);
    }

    console.log(`\n--- TEST 2: Mahasiswa2 (IDOR Check) Accessing file ---`);
    const resM2 = await fetch(url, { headers: { Authorization: `Bearer ${m2Token}` }});
    if (resM2.status === 403) {
      console.log(`SUCCESS: Mahasiswa2 got expected error: 403 Forbidden`);
    } else {
      console.log(`FAILED: Mahasiswa2 accessed the file! Status ${resM2.status}`);
    }

  } catch (err) {
    console.error("Test Error:", err.message);
  } finally {
    await prisma.$disconnect();
  }
}

runTests();
