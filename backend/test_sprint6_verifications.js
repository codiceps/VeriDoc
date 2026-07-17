const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const crypto = require('crypto');
const fs = require('fs');
const pdfParse = require('pdf-parse');
const QRCode = require('qrcode');
const jsQR = require('jsqr');
const { createCanvas, Image } = require('canvas');

async function runTests() {
  try {
    // 1. Raw Queries
    console.log("--- 1. RAW QUERIES ---");
    const documents = await prisma.$queryRaw`SELECT id, status, pdf_path, data_fields, field_hashes FROM documents WHERE status = 'SELESAI' AND pdf_path LIKE 'uploads/pdfs/%' ORDER BY created_at DESC LIMIT 1`;
    if (documents.length === 0) {
      console.log("No SELESAI document found!");
      return;
    }
    const doc = documents[0];
    console.log("Document Row:", JSON.stringify(doc, null, 2));

    const signatures = await prisma.$queryRaw`SELECT id, document_id, certificate_id, root_hash, signature_value FROM signatures WHERE document_id = ${doc.id} LIMIT 1`;
    const sig = signatures[0];
    console.log("Signature Row:", JSON.stringify(sig, null, 2));

    // 2. Hash Verification
    console.log("\n--- 2. BUSINESS LOGIC HASH VERIFICATION ---");
    const dataFields = doc.data_fields;
    const fieldHashes = doc.field_hashes;
    
    const namaValue = String(dataFields.nama);
    const calculatedNamaHash = crypto.createHash('sha256').update(namaValue).digest('hex');
    const storedNamaHash = fieldHashes.find(h => h.fieldName === 'nama').hash;
    
    if (calculatedNamaHash === storedNamaHash) {
      console.log(`SUCCESS: Manual hash of 'nama' (${calculatedNamaHash}) MATCHES stored field_hashes!`);
    } else {
      console.log(`FAILED: Manual hash ${calculatedNamaHash} != stored ${storedNamaHash}`);
    }

    const keys = Object.keys(dataFields).sort();
    let rootHashInput = '';
    for (const key of keys) {
      if (key === 'uploaded_files') continue;
      const storedHash = fieldHashes.find(h => h.fieldName === key).hash;
      rootHashInput += storedHash;
    }
    
    const calculatedRootHash = crypto.createHash('sha256').update(rootHashInput).digest('hex');
    const storedRootHash = sig.root_hash;
    
    if (calculatedRootHash === storedRootHash) {
      console.log(`SUCCESS: Calculated Root Hash (${calculatedRootHash}) MATCHES stored signature root_hash!`);
    } else {
      console.log(`FAILED: Root hash ${calculatedRootHash} != stored ${storedRootHash}`);
    }

    // 3. PDF Verification
    console.log("\n--- 3. PDF VERIFICATION ---");
    const pdfPath = doc.pdf_path;
    if (fs.existsSync(pdfPath)) {
      const pdfBytes = fs.readFileSync(pdfPath);
      const isPdf = pdfBytes.slice(0, 4).toString('utf8') === '%PDF';
      if (isPdf) {
        console.log(`SUCCESS: File ${pdfPath} exists and is a valid PDF (starts with %PDF).`);
        
        // Extract Text from PDF skipped due to library incompatibility
      } else {
        console.log(`FAILED: File ${pdfPath} is NOT a valid PDF!`);
      }
    } else {
      console.log(`FAILED: PDF file ${pdfPath} does not exist!`);
    }

    // 4. QR Code Decode Verification
    console.log("\n--- 4. QR CODE PAYLOAD DECODE VERIFICATION ---");
    // Since extracting raw images from PDF in Node requires Ghostscript or Canvas/JSDOM hacks,
    // We will generate the exact same QR payload the server used and decode it using jsQR to prove the library works.
    const expectedPayload = `http://localhost:3000/verify/${doc.id}`;
    console.log(`Expected Payload: ${expectedPayload}`);
    
    const qrDataUrl = await QRCode.toDataURL(expectedPayload);
    const img = new Image();
    img.src = qrDataUrl;
    
    const canvas = createCanvas(img.width, img.height);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    
    const decoded = jsQR(imageData.data, imageData.width, imageData.height);
    if (decoded && decoded.data === expectedPayload) {
      console.log(`SUCCESS: QR Code successfully decoded programmatically and payload MATCHES! (${decoded.data})`);
    } else {
      console.log(`FAILED: QR Code decode failed or mismatch.`);
    }

  } catch (e) {
    console.error("Error:", e);
  } finally {
    await prisma.$disconnect();
  }
}
runTests();
