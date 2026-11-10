const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const prisma = new PrismaClient();

const KEYS_DIR = path.join(__dirname, '..', 'keys');
const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY;

function ensureKeysDir() {
  if (!fs.existsSync(KEYS_DIR)) {
    fs.mkdirSync(KEYS_DIR, { recursive: true });
  }
}

function encryptPrivateKey(pem, password) {
  const salt = crypto.randomBytes(16);
  const key = crypto.pbkdf2Sync(password, salt, 100000, 32, 'sha256');
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-256-cbc', key, iv);
  let encrypted = cipher.update(pem, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return { encrypted, salt: salt.toString('hex'), iv: iv.toString('hex') };
}

function decryptPrivateKey(encryptedObj, password) {
  const salt = Buffer.from(encryptedObj.salt, 'hex');
  const iv = Buffer.from(encryptedObj.iv, 'hex');
  const key = crypto.pbkdf2Sync(password, salt, 100000, 32, 'sha256');
  const decipher = crypto.createDecipheriv('aes-256-cbc', key, iv);
  let decrypted = decipher.update(encryptedObj.encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

function generateSelfSignedCert(commonName, organization, keyPair) {
  const serial = crypto.randomBytes(16).toString('hex');
  const now = new Date();
  const expires = new Date(now);
  expires.setFullYear(expires.getFullYear() + 10);

  const certData = JSON.stringify({
    serial,
    commonName,
    organization,
    publicKey: keyPair.publicKey,
    validFrom: now.toISOString(),
    validTo: expires.toISOString(),
  });

  const sign = crypto.createSign('sha256');
  sign.update(certData);
  const signature = sign.sign(keyPair.privateKey, 'hex');

  return {
    serialNumber: serial,
    publicKeyPem: keyPair.publicKey,
    privateKeyPem: keyPair.privateKey,
    validFrom: now,
    validTo: expires,
    signature,
  };
}

function generateSignedCert(commonName, subjectKeyPair, issuerKeyPair, issuerSerial) {
  const serial = crypto.randomBytes(16).toString('hex');
  const now = new Date();
  const expires = new Date(now);
  expires.setFullYear(expires.getFullYear() + 5);

  const certData = JSON.stringify({
    serial,
    commonName,
    issuerSerial,
    publicKey: subjectKeyPair.publicKey,
    validFrom: now.toISOString(),
    validTo: expires.toISOString(),
  });

  const sign = crypto.createSign('sha256');
  sign.update(certData);
  const signature = sign.sign(issuerKeyPair.privateKey, 'hex');

  return {
    serialNumber: serial,
    publicKeyPem: subjectKeyPair.publicKey,
    privateKeyPem: subjectKeyPair.privateKey,
    validFrom: now,
    validTo: expires,
    signature,
  };
}

async function main() {
  console.log('Seeding database...');
  ensureKeysDir();

  const existingUsers = await prisma.user.count();
  if (existingUsers > 0) {
    console.log('Database already seeded. Skipping.');
    await prisma.$disconnect();
    return;
  }

  const hashedPassword = await bcrypt.hash('password123', 10);

  const mahasiswa = await prisma.user.create({
    data: {
      email: 'mahasiswa@test.com',
      name: 'Mahasiswa Test',
      password: hashedPassword,
      role: 'mahasiswa',
    },
  });
  console.log(`  ✅ User mahasiswa: ${mahasiswa.email}`);

  const mahasiswa2 = await prisma.user.create({
    data: {
      email: 'mahasiswa2@test.com',
      name: 'Mahasiswa Dua Test',
      password: hashedPassword,
      role: 'mahasiswa',
    },
  });
  console.log(`  ✅ User mahasiswa2: ${mahasiswa2.email}`);

  const baak = await prisma.user.create({
    data: {
      email: 'baak@test.com',
      name: 'BAAK Test',
      password: hashedPassword,
      role: 'baak',
    },
  });
  console.log(`  ✅ User BAAK: ${baak.email}`);

  const kaprodiUser = await prisma.user.create({
    data: {
      email: 'kaprodi@test.com',
      name: 'Kaprodi Test',
      password: hashedPassword,
      role: 'kaprodi',
    },
  });
  console.log(`  ✅ User Kaprodi: ${kaprodiUser.email}`);

  const rootCaKeyFile = path.join(KEYS_DIR, 'root_ca.key.enc');
  let rootCaKeys;
  let rootCaAlreadyExists = false;

  if (fs.existsSync(rootCaKeyFile)) {
    console.log('  Found existing Root CA key, using it...');
    const encObj = JSON.parse(fs.readFileSync(rootCaKeyFile, 'utf8'));
    const privPem = decryptPrivateKey(encObj, ENCRYPTION_KEY || 'dev-encryption-key');
    const pubPem = crypto.createPublicKey(crypto.createPrivateKey(privPem)).export({ type: 'spki', format: 'pem' });
    rootCaKeys = { privateKey: privPem, publicKey: pubPem };
    rootCaAlreadyExists = true;
  } else {
    console.log('  Generating Root CA keys...');
    rootCaKeys = crypto.generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    });
  }

  const rootCaCert = generateSelfSignedCert(
    'SiValidDoc Root CA',
    'Universitas Test',
    rootCaKeys,
  );

  if (!rootCaAlreadyExists) {
    const rootCaEncrypted = encryptPrivateKey(rootCaCert.privateKeyPem, ENCRYPTION_KEY || 'dev-encryption-key');
    fs.writeFileSync(rootCaKeyFile, JSON.stringify(rootCaEncrypted), 'utf8');
  }

  const rootCa = await prisma.rootCa.create({
    data: {
      common_name: 'SiValidDoc Root CA',
      organization: 'Universitas Test',
      valid_from: rootCaCert.validFrom,
      valid_to: rootCaCert.validTo,
      serial_number: rootCaCert.serialNumber,
      public_key_pem: rootCaCert.publicKeyPem,
      private_key_encrypted: rootCaCert.privateKeyPem,
    },
  });
  console.log(`  ✅ Root CA: ${rootCa.common_name} (serial: ${rootCa.serial_number})`);

  const kaprodiKeyFile = path.join(KEYS_DIR, 'kaprodi_test.key.enc');
  let kaprodiKeys;
  let kaprodiAlreadyExists = false;

  if (fs.existsSync(kaprodiKeyFile)) {
    console.log('  Found existing Kaprodi keys, using it...');
    const encObj = JSON.parse(fs.readFileSync(kaprodiKeyFile, 'utf8'));
    const privPem = decryptPrivateKey(encObj, ENCRYPTION_KEY || 'dev-encryption-key');
    const pubPem = crypto.createPublicKey(crypto.createPrivateKey(privPem)).export({ type: 'spki', format: 'pem' });
    kaprodiKeys = { privateKey: privPem, publicKey: pubPem };
    kaprodiAlreadyExists = true;
  } else {
    console.log('  Generating Kaprodi certificate keys...');
    kaprodiKeys = crypto.generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    });
  }

  const kaprodiCert = generateSignedCert(
    'Kaprodi Test',
    kaprodiKeys,
    rootCaKeys,
    rootCaCert.serialNumber,
  );

  if (!kaprodiAlreadyExists) {
    const kaprodiEncrypted = encryptPrivateKey(kaprodiCert.privateKeyPem, ENCRYPTION_KEY || 'dev-encryption-key');
    fs.writeFileSync(kaprodiKeyFile, JSON.stringify(kaprodiEncrypted), 'utf8');
  }

  await prisma.certificate.create({
    data: {
      user_id: kaprodiUser.id,
      root_ca_id: rootCa.id,
      common_name: 'Kaprodi Test',
      serial_number: kaprodiCert.serialNumber,
      public_key_pem: kaprodiCert.publicKeyPem,
      encrypted_private_key_path: kaprodiKeyFile,
      status: 'AKTIF',
      issued_at: kaprodiCert.validFrom,
      expires_at: kaprodiCert.validTo,
      // IssuerSerial root CA + tanda tangan root atas sertifikat (kanonik generateSignedCert)
      signature_issuer: rootCaCert.serialNumber,
      issuer_signature: kaprodiCert.signature,
    },
  });
  console.log(`  ✅ Certificate Kaprodi: ${kaprodiCert.serialNumber}`);

  console.log('\n✅ Seed complete!');
  console.log('   Login credentials:');
  console.log('   - mahasiswa@test.com / password123 (role: mahasiswa)');
  console.log('   - baak@test.com / password123 (role: baak)');
  console.log('   - kaprodi@test.com / password123 (role: kaprodi)');
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
