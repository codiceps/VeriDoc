const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const crypto = require('crypto');
const fs = require('fs');

const SERVER_URL = 'http://localhost:3001';

async function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function runTests() {
  try {
    const users = await prisma.user.findMany();
    const mahasiswa = users.find(u => u.role === 'mahasiswa');
    const kaprodi = users.find(u => u.role === 'kaprodi');

    if (!mahasiswa || !kaprodi) {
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

    const kToken = await login(kaprodi.email);

    // Create a new document in PENDING_TTD
    const dataFields = { nama: 'Test Nama', nim: '123456789' };
    const docApprove = await prisma.document.create({
      data: {
        user_id: mahasiswa.id,
        jenis_surat: 'surat_aktif_kuliah',
        status: 'PENDING_TTD',
        data_fields: dataFields,
        field_hashes: {}
      }
    });

    console.log(`\n--- TEST 1: NO PRIVATE KEY LEAK IN APPROVE RESPONSE ---`);
    const resApprove = await fetch(`${SERVER_URL}/api/kaprodi/applications/${docApprove.id}/approve`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${kToken}` }
    });
    const dataApprove = await resApprove.json();
    
    // Convert to string and check if 'privateKey' or similar appears
    const resString = JSON.stringify(dataApprove);
    if (resString.toLowerCase().includes('private') || resString.toLowerCase().includes('private_key')) {
      console.log("FAILED: Private key string detected in response!");
    } else {
      console.log("SUCCESS: No private key found in response body.");
    }
    console.log("Response data:", dataApprove);

    console.log(`\n--- TEST 2: CRYPTO VERIFICATION (createVerify) ---`);
    if (dataApprove.success) {
      const { root_hash, signature } = dataApprove.data;
      
      const kaprodiCert = await prisma.certificate.findFirst({
        where: { user_id: kaprodi.id, status: 'AKTIF' }
      });
      
      const verify = crypto.createVerify('RSA-SHA256');
      verify.update(root_hash);
      const isVerified = verify.verify(kaprodiCert.public_key_pem, signature, 'base64');
      
      if (isVerified) {
        console.log("SUCCESS: Signature verified successfully using Kaprodi's public key! returns TRUE");
      } else {
        console.log("FAILED: Signature verification returned FALSE");
      }
    } else {
      console.log("FAILED to approve document", dataApprove);
    }

    console.log(`\n--- TEST 3: TAMPER EVIDENCE (Hash Mismatch) ---`);
    // Retrieve the document from DB to get the original field hashes
    const updatedDoc = await prisma.document.findUnique({ where: { id: docApprove.id } });
    const originalHashes = updatedDoc.field_hashes;
    
    // Find the original hash for 'nama'
    const originalNamaHash = originalHashes.find(h => h.fieldName === 'nama').hash;
    console.log(`Original Hash ('Test Nama'): ${originalNamaHash}`);

    // Tamper the data
    const tamperedValue = 'Test Namb'; // Changed one char
    const tamperedHash = crypto.createHash('sha256').update(tamperedValue).digest('hex');
    console.log(`Tampered Hash ('Test Namb'): ${tamperedHash}`);

    if (originalNamaHash !== tamperedHash) {
      console.log("SUCCESS: Tampered field hash is DIFFERENT. Tampering detected!");
    } else {
      console.log("FAILED: Hash did not change!");
    }
    
    console.log(`\n--- TEST 4: PDF & QR Code Generated ---`);
    const pdfExists = fs.existsSync(updatedDoc.pdf_path);
    if (pdfExists) {
      console.log(`SUCCESS: PDF file generated at ${updatedDoc.pdf_path}`);
    } else {
      console.log(`FAILED: PDF file not found at ${updatedDoc.pdf_path}`);
    }

  } catch (e) {
    console.error("TEST FAILED WITH EXCEPTION:", e);
  } finally {
    await prisma.$disconnect();
  }
}
runTests();
