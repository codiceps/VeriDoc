const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const SERVER_URL = 'http://localhost:3001';

async function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function runTests() {
  try {
    const users = await prisma.user.findMany();
    const mahasiswa = users.find(u => u.role === 'mahasiswa' && u.email !== 'mahasiswa2@test.com');
    const baak = users.find(u => u.role === 'baak');
    const kaprodi = users.find(u => u.role === 'kaprodi');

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
    const bToken = await login(baak.email);
    const kToken = await login(kaprodi.email);

    console.log("\n--- TEST 1: RBAC FOR KAPRODI ENDPOINT ---");
    const resMahasiswa = await fetch(`${SERVER_URL}/api/kaprodi/applications`, { headers: { Authorization: `Bearer ${mToken}` }});
    if (resMahasiswa.status === 403) console.log(`SUCCESS: Mahasiswa got 403`);
    else console.log(`FAILED: Mahasiswa status ${resMahasiswa.status}`);

    const resBaak = await fetch(`${SERVER_URL}/api/kaprodi/applications`, { headers: { Authorization: `Bearer ${bToken}` }});
    if (resBaak.status === 403) console.log(`SUCCESS: BAAK got 403`);
    else console.log(`FAILED: BAAK status ${resBaak.status}`);

    // Create 2 test documents for approve/reject flows
    const docApprove = await prisma.document.create({
      data: {
        user_id: mahasiswa.id,
        jenis_surat: 'surat_aktif_kuliah',
        status: 'PENDING_TTD',
        data_fields: { uploaded_files: [{ path: 'uploads/test.png', originalName: 'test.png' }] },
        field_hashes: {}
      }
    });

    const docReject = await prisma.document.create({
      data: {
        user_id: mahasiswa.id,
        jenis_surat: 'surat_aktif_kuliah',
        status: 'PENDING_TTD',
        data_fields: {},
        field_hashes: {}
      }
    });

    console.log("\n--- TEST 2: KAPRODI FLOW APPROVE ---");
    const resApprove = await fetch(`${SERVER_URL}/api/kaprodi/applications/${docApprove.id}/approve`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${kToken}` }
    });
    const dataApprove = await resApprove.json();
    if (dataApprove.success && dataApprove.data.document.status === 'SELESAI') {
      console.log("SUCCESS: Document approved and status is SELESAI");
    } else {
      console.log("FAILED: Approve failed", dataApprove);
    }
    const auditApprove = await prisma.auditLog.findFirst({
      where: { entity_id: docApprove.id, action: 'SIGN_APPROVE' }
    });
    if (auditApprove) console.log("SUCCESS: Audit log SIGN_APPROVE created!");
    else console.log("FAILED: No SIGN_APPROVE audit log found!");


    console.log("\n--- TEST 3: KAPRODI FLOW REJECT ---");
    const resRejectNoReason = await fetch(`${SERVER_URL}/api/kaprodi/applications/${docReject.id}/reject`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${kToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    });
    if (resRejectNoReason.status === 400) console.log("SUCCESS: Reject without reason got 400");
    else console.log("FAILED: Reject without reason didn't fail properly", resRejectNoReason.status);

    const resRejectReason = await fetch(`${SERVER_URL}/api/kaprodi/applications/${docReject.id}/reject`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${kToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: "Tidak memenuhi syarat Kaprodi" })
    });
    const dataReject = await resRejectReason.json();
    if (dataReject.success && dataReject.data.document.status === 'DITOLAK' && dataReject.data.document.rejection_reason === 'Tidak memenuhi syarat Kaprodi') {
      console.log("SUCCESS: Document rejected, status DITOLAK with reason saved");
    } else {
      console.log("FAILED: Reject failed", dataReject);
    }
    const auditReject = await prisma.auditLog.findFirst({
      where: { entity_id: docReject.id, action: 'SIGN_REJECT' }
    });
    if (auditReject) console.log("SUCCESS: Audit log SIGN_REJECT created!");
    else console.log("FAILED: No SIGN_REJECT audit log found!");


    console.log("\n--- TEST 4: KAPRODI FILE ACCESS ---");
    // Use docApprove which has uploaded_files
    const url = `${SERVER_URL}/api/applications/${docApprove.id}/files/test.png`;
    const resFile = await fetch(url, { headers: { Authorization: `Bearer ${kToken}` }});
    // the file doesn't actually exist on disk in our test, but it should return 404 NOT 403.
    // If it returns 403, it means authorization blocked it. If it returns 404, it means authorization passed but file not found.
    if (resFile.status === 404) {
      console.log(`SUCCESS: Kaprodi bypassed authorization (Got 404 since test.png doesn't exist on disk, not 403)`);
    } else if (resFile.status === 200) {
      console.log(`SUCCESS: Kaprodi accessed file successfully`);
    } else {
      console.log(`FAILED: Kaprodi got status ${resFile.status} when accessing file`);
    }

  } catch (e) {
    console.error("TEST FAILED WITH EXCEPTION:", e);
  } finally {
    await prisma.$disconnect();
  }
}
runTests();
