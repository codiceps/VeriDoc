require('dotenv').config(); // MUST load from actual .env
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const http = require('http');

const PORT = process.env.PORT || 3001;

function makeRequest(method, path, body = null) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port: PORT,
      path: path,
      method: method,
      headers: {
        'Content-Type': 'application/json'
      }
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
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function runTests() {
  console.log(`Starting tests targeting API on PORT ${PORT} loaded from .env`);
  try {
    // GET A SELESAI DOCUMENT
    const selesaiDocs = await prisma.$queryRaw`SELECT id FROM documents WHERE status = 'SELESAI' AND pdf_path LIKE 'uploads/pdfs/%' ORDER BY created_at DESC LIMIT 1`;
    if (selesaiDocs.length === 0) throw new Error("No SELESAI document found!");
    const validId = selesaiDocs[0].id;
    console.log("Selected validId:", validId);

    console.log(`\n--- 1. TEST VALID DOCUMENT (SELESAI) ---`);
    let res = await makeRequest('GET', `/api/verify/${validId}`);
    console.log(`Status: ${res.status}`);
    console.log(`Body:`, JSON.stringify(res.data, null, 2));
    if (res.data.data.verified && res.data.data.verification_details.all_fields_match) {
      console.log(`SUCCESS: Document is 100% valid.`);
    }

    console.log(`\n--- 2. TEST PENDING DOCUMENT ---`);
    // Find or create a pending doc
    const pendingDocs = await prisma.$queryRaw`SELECT id FROM documents WHERE status = 'PENDING_TTD' OR status = 'PENDING_VERIFIKASI' LIMIT 1`;
    let pendingId;
    if (pendingDocs.length > 0) {
      pendingId = pendingDocs[0].id;
    } else {
      console.log("No pending document found, skipping or needs seed.");
    }
    if (pendingId) {
      res = await makeRequest('GET', `/api/verify/${pendingId}`);
      console.log(`Status: ${res.status}`);
      console.log(`Body:`, JSON.stringify(res.data, null, 2));
      if (!res.data.data.verified) console.log("SUCCESS: PENDING document correctly handled.");
    }

    console.log(`\n--- 3. TEST 404 NOT FOUND ---`);
    res = await makeRequest('GET', `/api/verify/00000000-0000-0000-0000-000000000000`);
    console.log(`Status: ${res.status}`);
    if (res.status === 404) console.log("SUCCESS: 404 handled properly.");

    console.log(`\n--- 4. TEST TAMPER EVIDENCE ---`);
    // Tamper the SELESAI document directly in the database
    const doc = await prisma.document.findUnique({ where: { id: validId } });
    const originalNama = doc.data_fields.nama;
    
    // Malicious update
    const tamperedData = { ...doc.data_fields, nama: 'HACKED NAMA' };
    await prisma.document.update({
      where: { id: validId },
      data: { data_fields: tamperedData }
    });
    
    console.log("TAMPERED database field 'nama' to 'HACKED NAMA'. Making request...");
    res = await makeRequest('GET', `/api/verify/${validId}`);
    console.log(`Status: ${res.status}`);
    console.log(`Verification Details:`, JSON.stringify(res.data.data.verification_details, null, 2));
    
    const namaField = res.data.data.fields.find(f => f.fieldName === 'nama');
    if (namaField && namaField.status === 'TIDAK_VALID') {
      console.log(`SUCCESS: Tampered field 'nama' correctly identified as TIDAK_VALID!`);
    }

    // REVERT TAMPER
    await prisma.document.update({
      where: { id: validId },
      data: { data_fields: doc.data_fields }
    });
    console.log("Reverted database tamper.");

    console.log(`\n--- 5. CHECK FOR DATA LEAK ---`);
    const strBody = JSON.stringify(res.data);
    if (!strBody.includes('user_id') && !strBody.includes('actor_id')) {
      console.log("SUCCESS: No internal user_id or actor_id leaked in the response!");
    } else {
      console.log("FAILED: Data leak detected!");
    }

  } catch (e) {
    console.error("Test error:", e);
  } finally {
    await prisma.$disconnect();
  }
}

runTests();
