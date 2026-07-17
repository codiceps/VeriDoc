const prisma = require('../config/prisma');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { PDFDocument, rgb } = require('pdf-lib');
const QRCode = require('qrcode');
const AppError = require('../utils/AppError');

function decryptPrivateKey(encryptedObj, password) {
  const salt = Buffer.from(encryptedObj.salt, 'hex');
  const iv = Buffer.from(encryptedObj.iv, 'hex');
  const key = crypto.pbkdf2Sync(password, salt, 100000, 32, 'sha256');
  const decipher = crypto.createDecipheriv('aes-256-cbc', key, iv);
  let decrypted = decipher.update(encryptedObj.encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

exports.signDocument = async (documentId, kaprodiUserId) => {
  // 1. Get Document
  const document = await prisma.document.findUnique({
    where: { id: documentId },
    include: { user: true }
  });

  if (!document) throw new AppError('Document not found', 404);

  // 2. Hash per field
  const dataFields = document.data_fields;
  const fieldHashes = [];
  let rootHashInput = '';

  // Sort keys to ensure consistent order
  const keys = Object.keys(dataFields).sort();
  for (const key of keys) {
    if (key === 'uploaded_files') continue; // Don't hash uploaded files array directly for the document text
    
    const value = String(dataFields[key]);
    const hash = crypto.createHash('sha256').update(value).digest('hex');
    fieldHashes.push({ fieldName: key, hash });
    rootHashInput += hash;
  }

  // Calculate Root Hash
  const rootHash = crypto.createHash('sha256').update(rootHashInput).digest('hex');

  // 3. Get Kaprodi Private Key
  const certificate = await prisma.certificate.findFirst({
    where: { user_id: kaprodiUserId, status: 'AKTIF' }
  });

  if (!certificate) throw new AppError('Kaprodi does not have an active certificate', 400);

  const keyPath = path.resolve(certificate.encrypted_private_key_path);
  if (!fs.existsSync(keyPath)) {
    throw new AppError('Encrypted private key file not found', 500);
  }

  const encryptedKeyJson = JSON.parse(fs.readFileSync(keyPath, 'utf8'));
  const encryptionKey = process.env.ENCRYPTION_KEY || 'dev-encryption-key';
  
  let privateKeyPem;
  try {
    privateKeyPem = decryptPrivateKey(encryptedKeyJson, encryptionKey);
  } catch (err) {
    throw new AppError('Failed to decrypt private key', 500);
  }

  // 4. Sign Root Hash (RSA-2048) -> format base64
  const sign = crypto.createSign('RSA-SHA256');
  sign.update(rootHash);
  const signatureBase64 = sign.sign(privateKeyPem, 'base64');

  // Save Signature
  await prisma.signature.create({
    data: {
      document_id: documentId,
      certificate_id: certificate.id,
      root_hash: rootHash,
      signature_value: signatureBase64,
      signed_at: new Date()
    }
  });

  // Update Document hashes
  await prisma.document.update({
    where: { id: documentId },
    data: { field_hashes: fieldHashes }
  });

  // 5. Generate PDF
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]); // A4 size
  
  const { width, height } = page.getSize();
  
  page.drawText(`SURAT KETERANGAN`, { x: 50, y: height - 50, size: 20 });
  page.drawText(`Jenis: ${document.jenis_surat.replace(/_/g, ' ').toUpperCase()}`, { x: 50, y: height - 80, size: 14 });
  
  let yPos = height - 120;
  for (const key of keys) {
    if (key === 'uploaded_files') continue;
    page.drawText(`${key}: ${dataFields[key]}`, { x: 50, y: yPos, size: 12 });
    yPos -= 20;
  }

  page.drawText(`Document ID: ${documentId}`, { x: 50, y: 50, size: 10, color: rgb(0.5, 0.5, 0.5) });

  // 6. Generate QR Code
  // payload: verification URL
  const verifyUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/verify/${documentId}`;
  const qrDataUrl = await QRCode.toDataURL(verifyUrl);
  
  // Convert DataURL to Image Buffer
  const qrBuffer = Buffer.from(qrDataUrl.split(',')[1], 'base64');
  const qrImage = await pdfDoc.embedPng(qrBuffer);
  
  page.drawImage(qrImage, {
    x: width - 150,
    y: 50,
    width: 100,
    height: 100
  });

  // Save PDF
  const pdfBytes = await pdfDoc.save();
  const pdfDir = path.resolve('uploads', 'pdfs');
  if (!fs.existsSync(pdfDir)) {
    fs.mkdirSync(pdfDir, { recursive: true });
  }
  
  const pdfFileName = `dokumen-${documentId}.pdf`;
  const finalPdfPath = path.join(pdfDir, pdfFileName);
  fs.writeFileSync(finalPdfPath, pdfBytes);

  return {
    success: true,
    pdf_path: `uploads/pdfs/${pdfFileName}`,
    root_hash: rootHash,
    signature: signatureBase64
  };
};
