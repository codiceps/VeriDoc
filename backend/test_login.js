const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const SERVER_URL = 'http://localhost:3001';

async function runTests() {
  try {
    const users = await prisma.user.findMany();
    const mahasiswa = users.find(u => u.role === 'mahasiswa');
    
    console.log("Mahasiswa:", mahasiswa.email);

    const res = await fetch(`${SERVER_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: mahasiswa.email, password: 'password123' })
    });
    
    const data = await res.json();
    console.log("Login Data:", data);

  } catch (err) {
    console.error("Test Error:", err.message);
  } finally {
    await prisma.$disconnect();
  }
}

runTests();
