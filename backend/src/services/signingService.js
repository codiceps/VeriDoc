const prisma = require('../config/prisma');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');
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

function formatIndoDate(date) {
  const months = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];
  const d = date.getDate();
  const m = months[date.getMonth()];
  const y = date.getFullYear();
  return `${d} ${m} ${y}`;
}

function getAssetPath(filename) {
  const candidate1 = path.resolve(__dirname, '../assets', filename);
  const candidate2 = path.resolve(__dirname, '../../assets', filename);
  if (fs.existsSync(candidate1)) return candidate1;
  if (fs.existsSync(candidate2)) return candidate2;
  return null;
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

  // 3. Get Kaprodi Private Key & Certificate
  const certificate = await prisma.certificate.findFirst({
    where: { user_id: kaprodiUserId, status: 'AKTIF' },
    include: { user: true }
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

  // 5. Generate Official Letter PDF
  const pdfDoc = await PDFDocument.create();
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontItalic = await pdfDoc.embedFont(StandardFonts.HelveticaOblique);

  const page = pdfDoc.addPage([595.28, 841.89]); // A4 Size: 595 x 842 points
  const { width, height } = page.getSize();

  // Colors
  const black = rgb(0.1, 0.1, 0.1);
  const darkNavy = rgb(0.06, 0.15, 0.35);
  const grayText = rgb(0.35, 0.35, 0.35);
  const lightGray = rgb(0.7, 0.7, 0.7);

  // --- KOP SURAT (LETTERHEAD) ---
  const logoPath = getAssetPath('logo-kampus.png');
  if (logoPath && fs.existsSync(logoPath)) {
    const logoBytes = fs.readFileSync(logoPath);
    const logoImg = await pdfDoc.embedPng(logoBytes);
    page.drawImage(logoImg, {
      x: 52,
      y: height - 105,
      width: 58,
      height: 58
    });
  }

  // Header Texts
  page.drawText('KEMENTERIAN PENDIDIKAN TINGGI, SAINS, DAN TEKNOLOGI', {
    x: 125,
    y: height - 58,
    size: 10,
    font: fontBold,
    color: darkNavy,
  });
  page.drawText('UNIVERSITAS TEKNOLOGI VERIDOC', {
    x: 125,
    y: height - 73,
    size: 14,
    font: fontBold,
    color: darkNavy,
  });
  page.drawText('FAKULTAS ILMU KOMPUTER', {
    x: 125,
    y: height - 88,
    size: 11,
    font: fontBold,
    color: black,
  });
  page.drawText('Jl. Kampus Merdeka No. 10, Jakarta Selatan 12340 | Telp. (021) 7891234', {
    x: 125,
    y: height - 101,
    size: 8,
    font: fontRegular,
    color: grayText,
  });
  page.drawText('Laman: www.veridoc.ac.id | Pos-el: akademik@veridoc.ac.id', {
    x: 125,
    y: height - 112,
    size: 8,
    font: fontRegular,
    color: grayText,
  });

  // Double divider line under letterhead
  page.drawLine({
    start: { x: 50, y: height - 122 },
    end: { x: width - 50, y: height - 122 },
    thickness: 2.0,
    color: darkNavy,
  });
  page.drawLine({
    start: { x: 50, y: height - 126 },
    end: { x: width - 50, y: height - 126 },
    thickness: 0.6,
    color: darkNavy,
  });

  // --- JUDUL SURAT & NOMOR ---
  const isSKL = document.jenis_surat === 'skl';
  const judulSurat = isSKL ? 'SURAT KETERANGAN LULUS' : 'SURAT KETERANGAN AKTIF KULIAH';
  const nomorSurat = `Nomor: B/${documentId.slice(0, 4).toUpperCase()}/UN.VD/FIK/KM/${new Date().getFullYear()}`;

  const judulWidth = fontBold.widthOfTextAtSize(judulSurat, 13);
  page.drawText(judulSurat, {
    x: (width - judulWidth) / 2,
    y: height - 155,
    size: 13,
    font: fontBold,
    color: black,
  });

  // Underline under title
  page.drawLine({
    start: { x: (width - judulWidth) / 2, y: height - 158 },
    end: { x: (width + judulWidth) / 2, y: height - 158 },
    thickness: 1.0,
    color: black,
  });

  const nomorWidth = fontRegular.widthOfTextAtSize(nomorSurat, 9.5);
  page.drawText(nomorSurat, {
    x: (width - nomorWidth) / 2,
    y: height - 171,
    size: 9.5,
    font: fontRegular,
    color: black,
  });

  // --- PEMBUKA ---
  page.drawText('Dekan / Ketua Program Studi Fakultas Ilmu Komputer Universitas Teknologi VeriDoc dengan ini', {
    x: 52,
    y: height - 200,
    size: 10,
    font: fontRegular,
    color: black,
  });
  page.drawText('menerangkan bahwa:', {
    x: 52,
    y: height - 214,
    size: 10,
    font: fontRegular,
    color: black,
  });

  // --- TABEL DATA MAHASISWA ---
  const fieldLabels = {
    nama_lengkap: 'Nama Lengkap',
    nim: 'Nomor Induk Mahasiswa (NIM)',
    program_studi: 'Program Studi',
    semester: 'Semester / Jenjang',
    tahun_akademik: 'Tahun Akademik',
    tujuan: 'Keperluan',
    ipk: 'Indeks Prestasi Kumulatif (IPK)',
    tanggal_lulus: 'Tanggal Kelulusan'
  };

  let rowY = height - 240;
  const col1X = 72;
  const colColonX = 235;
  const col2X = 245;

  for (const key of keys) {
    if (key === 'uploaded_files') continue;
    const label = fieldLabels[key] || key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
    const val = String(dataFields[key] || '-');

    page.drawText(label, {
      x: col1X,
      y: rowY,
      size: 10,
      font: fontRegular,
      color: black,
    });
    page.drawText(':', {
      x: colColonX,
      y: rowY,
      size: 10,
      font: fontBold,
      color: black,
    });
    page.drawText(val, {
      x: col2X,
      y: rowY,
      size: 10,
      font: (key === 'nama_lengkap' || key === 'nim') ? fontBold : fontRegular,
      color: black,
    });

    rowY -= 19;
  }

  // --- KETERANGAN / PENUTUP ---
  rowY -= 15;
  if (isSKL) {
    page.drawText('Adalah benar yang bersangkutan telah dinyatakan LULUS dari Program Studi tersebut di atas dan telah', {
      x: 52,
      y: rowY,
      size: 10,
      font: fontRegular,
      color: black,
    });
    rowY -= 14;
    page.drawText('memenuhi seluruh persyaratan akademik yang ditentukan untuk memperoleh ijazah sarjana.', {
      x: 52,
      y: rowY,
      size: 10,
      font: fontRegular,
      color: black,
    });
  } else {
    page.drawText('Adalah benar mahasiswa yang bersangkutan tercatat aktif mengikuti kegiatan perkuliahan pada semester', {
      x: 52,
      y: rowY,
      size: 10,
      font: fontRegular,
      color: black,
    });
    rowY -= 14;
    page.drawText('dan tahun akademik yang tertera di atas.', {
      x: 52,
      y: rowY,
      size: 10,
      font: fontRegular,
      color: black,
    });
  }

  rowY -= 20;
  page.drawText('Demikian surat keterangan ini dibuat dengan sebenar-benarnya untuk dapat dipergunakan sebagaimana', {
    x: 52,
    y: rowY,
    size: 10,
    font: fontRegular,
    color: black,
  });
  rowY -= 14;
  page.drawText('mestinya oleh pihak yang berkepentingan.', {
    x: 52,
    y: rowY,
    size: 10,
    font: fontRegular,
    color: black,
  });

  // --- 6. BAGIAN TANDA TANGAN, STEMPEL & QR CODE ---
  // Layout (Y dari atas halaman, pdf-lib Y=0 di bawah):
  //   signSectionY        → tanggal
  //   signSectionY - 14   → "Ketua Program Studi,"
  //   signSectionY - 30   → gambar TTD  (tinggi 55 pt, bawah ttd = signSectionY - 85)
  //   signSectionY - 90   → nama kaprodi (di bawah TTD)
  //   signSectionY - 102  → garis bawah nama
  //   signSectionY - 114  → NIP
  const signSectionY = 240;
  const kaprodiName = certificate.common_name || certificate.user?.name || 'Dr. Ir. Hendra Gunawan, M.T.';
  const signDateStr = `Jakarta, ${formatIndoDate(new Date())}`;

  // Right Side: Pejabat Penandatangan
  const rightColX = width - 230;
  page.drawText(signDateStr, {
    x: rightColX,
    y: signSectionY,
    size: 9.5,
    font: fontRegular,
    color: black,
  });
  page.drawText('Ketua Program Studi,', {
    x: rightColX,
    y: signSectionY - 14,
    size: 10,
    font: fontRegular,
    color: black,
  });

  // Embed Wet Signature PNG (ttd-kaprodi.png) — di antara "Ketua Program Studi" dan nama
  const ttdPath = getAssetPath('ttd-kaprodi.png');
  if (ttdPath && fs.existsSync(ttdPath)) {
    const ttdBytes = fs.readFileSync(ttdPath);
    const ttdImg = await pdfDoc.embedPng(ttdBytes);
    page.drawImage(ttdImg, {
      x: rightColX - 10,
      y: signSectionY - 70,
      width: 130,
      height: 52,
    });
  }

  // Embed Official Stamp PNG (stempel-kampus.png) — sedikit overlap ke kiri TTD
  const stempelPath = getAssetPath('stempel-kampus.png');
  if (stempelPath && fs.existsSync(stempelPath)) {
    const stempelBytes = fs.readFileSync(stempelPath);
    const stempelImg = await pdfDoc.embedPng(stempelBytes);
    page.drawImage(stempelImg, {
      x: rightColX - 38,
      y: signSectionY - 76,
      width: 76,
      height: 76,
    });
  }

  // Signer Name & NIP — di bawah TTD (signSectionY - 70 - 52 = signSectionY - 122)
  page.drawText(kaprodiName, {
    x: rightColX,
    y: signSectionY - 90,
    size: 10,
    font: fontBold,
    color: black,
  });
  page.drawLine({
    start: { x: rightColX, y: signSectionY - 92 },
    end: { x: rightColX + fontBold.widthOfTextAtSize(kaprodiName, 10), y: signSectionY - 92 },
    thickness: 0.8,
    color: black,
  });
  page.drawText('NIP. 19780512 200312 1 002', {
    x: rightColX,
    y: signSectionY - 104,
    size: 9,
    font: fontRegular,
    color: grayText,
  });

  // Left Side: Verification QR Code & Integrity Seal
  // FRONTEND_URL bisa berisi daftar origin dipisah koma — ambil HANYA origin
  // pertama. Isi QR TIDAK ikut hash/tanda tangan: hash dihitung dari
  // data_fields (bagian 1-2 fungsi ini), QR hanya gambar di PDF.
  const qrSectionX = 52;
  const frontendOrigin = String(process.env.FRONTEND_URL || '')
    .split(',')[0]
    .trim()
    .replace(/\/+$/, '');
  const verifyUrl = `${frontendOrigin || 'http://localhost:5173'}/verify/${documentId}`;
  const qrDataUrl = await QRCode.toDataURL(verifyUrl, {
    margin: 1,
    width: 200,
    color: { dark: '#111827', light: '#ffffff' }
  });
  const qrBuffer = Buffer.from(qrDataUrl.split(',')[1], 'base64');
  const qrImage = await pdfDoc.embedPng(qrBuffer);

  page.drawImage(qrImage, {
    x: qrSectionX,
    y: signSectionY - 85,
    width: 76,
    height: 76,
  });

  page.drawText('Pindai untuk Verifikasi Keaslian Dokumen', {
    x: qrSectionX + 84,
    y: signSectionY - 26,
    size: 8.5,
    font: fontBold,
    color: darkNavy,
  });
  page.drawText('Keamanan: SHA-256 Root Hash & RSA-2048 PKI', {
    x: qrSectionX + 84,
    y: signSectionY - 38,
    size: 7.5,
    font: fontRegular,
    color: grayText,
  });
  page.drawText(`ID Dokumen: ${documentId.slice(0, 18)}...`, {
    x: qrSectionX + 84,
    y: signSectionY - 50,
    size: 7.5,
    font: fontRegular,
    color: grayText,
  });
  page.drawText('Diterbitkan melalui Sistem Resmi VeriDoc', {
    x: qrSectionX + 84,
    y: signSectionY - 62,
    size: 7.5,
    font: fontItalic,
    color: grayText,
  });

  // Bottom Notice
  page.drawLine({
    start: { x: 50, y: 55 },
    end: { x: width - 50, y: 55 },
    thickness: 0.5,
    color: lightGray,
  });
  page.drawText('Dokumen ini diterbitkan secara sah dan terlindungi integritas kriptografi melalui Sistem VeriDoc. Keabsahan dapat diverifikasi publik melalui QR Code di atas.', {
    x: 52,
    y: 43,
    size: 7,
    font: fontRegular,
    color: grayText,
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
