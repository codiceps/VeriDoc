const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const crypto = require('crypto');

/*
 * Validasi rantai sertifikat (Konsolidasi K10).
 * Memastikan sertifikat penandatangan benar-benar diterbitkan root CA:
 * 1) verifikasi tanda tangan root (certificate.issuer_signature, hex) atas
 *    certData kanonik generateSignedCert (JSON {serial, commonName,
 *    issuerSerial, publicKey, validFrom, validTo}) dengan root_ca.public_key_pem;
 * 2) certificate.signature_issuer wajib cocok dengan serial root CA;
 * 3) masa berlaku root CA dan sertifikat diperiksa pada waktu verifikasi.
 */
exports.verifyCertificateChain = (certificate, rootCa) => {
  try {
    if (!certificate || !rootCa || !certificate.issuer_signature || !certificate.signature_issuer) return false;

    // 1) Verifikasi tanda tangan root atas certData kanonik
    const certData = JSON.stringify({
      serial: certificate.serial_number,
      commonName: certificate.common_name,
      issuerSerial: certificate.signature_issuer,
      publicKey: certificate.public_key_pem,
      validFrom: new Date(certificate.issued_at).toISOString(),
      validTo: new Date(certificate.expires_at).toISOString(),
    });
    const verify = crypto.createVerify('SHA256');
    verify.update(certData);
    verify.end();
    const issuerSignatureValid = verify.verify(rootCa.public_key_pem, certificate.issuer_signature, 'hex');
    if (!issuerSignatureValid) return false;

    // 2) IssuerSerial wajib cocok dengan serial root CA penerbit
    if (certificate.signature_issuer !== rootCa.serial_number) return false;

    // 3) Masa berlaku root CA dan sertifikat
    const now = new Date();
    const certPeriodValid = now >= new Date(certificate.issued_at) && now <= new Date(certificate.expires_at);
    const rootPeriodValid = now >= new Date(rootCa.valid_from) && now <= new Date(rootCa.valid_to);
    return certPeriodValid && rootPeriodValid;
  } catch {
    return false;
  }
};

exports.verifyDocument = async (req, res, next) => {
  try {
    const { documentId } = req.params;
    console.log("Verify called with documentId:", documentId);

    // 1. Fetch document and related signature and certificate (plus root CA penerbit)
    const document = await prisma.document.findUnique({
      where: { id: documentId },
      include: {
        signature: {
          include: {
            certificate: {
              include: {
                issuedBy: true,
              },
            },
          },
        },
      },
    });

    if (!document) {
      return res.status(404).json({
        success: false,
        message: 'Dokumen tidak ditemukan',
      });
    }

    // 2. Explicit handling for NON SELESAI statuses
    if (document.status !== 'SELESAI') {
      return res.status(200).json({
        success: true,
        data: {
          verified: false,
          message: 'Dokumen belum ditandatangani atau tidak tersedia untuk diverifikasi',
          status: document.status
        }
      });
    }

    const signature = document.signature;
    if (!signature || !signature.certificate) {
      return res.status(200).json({
        success: true,
        data: {
          verified: false,
          message: 'Data tanda tangan digital tidak ditemukan, dokumen tidak valid',
          status: document.status
        }
      });
    }

    // Validasi rantai sertifikat sampai root CA (lihat verifyCertificateChain di atas).
    // Sumber root: relasi signature_issuer; fallback root_ca_id (kompatibel data lama).
    const certificate = signature.certificate;
    const rootCa = certificate.issuedBy || certificate.root_ca;
    const chainValid = exports.verifyCertificateChain(certificate, rootCa);

    // 3. Recompute Field Hashes
    const dataFields = document.data_fields || {};
    const storedFieldHashes = document.field_hashes || []; // Array of { fieldName, hash }
    const fieldStatus = [];

    const keys = Object.keys(dataFields).sort();
    let rootHashInput = '';

    for (const key of keys) {
      if (key === 'uploaded_files') continue;

      const value = String(dataFields[key]);
      const currentHash = crypto.createHash('sha256').update(value).digest('hex');
      
      const stored = storedFieldHashes.find(h => h.fieldName === key);
      
      if (!stored) {
        fieldStatus.push({
          fieldName: key,
          status: 'TIDAK_DITEMUKAN',
          value: value
        });
      } else if (stored.hash === currentHash) {
        fieldStatus.push({
          fieldName: key,
          status: 'VALID',
          value: value
        });
        rootHashInput += currentHash;
      } else {
        fieldStatus.push({
          fieldName: key,
          status: 'TIDAK_VALID',
          value: value
        });
        rootHashInput += stored.hash; // use stored hash for root calculation to test signature exactly
      }
    }

    // 4. Verify Root Hash & Signature
    // For root_hash, we must hash the concatenation of all stored hashes to see if the root_hash itself was tampered.
    let recomputedRootHashInput = '';
    for (const key of keys) {
      if (key === 'uploaded_files') continue;
      const stored = storedFieldHashes.find(h => h.fieldName === key);
      if (stored) recomputedRootHashInput += stored.hash;
    }
    const recomputedRootHash = crypto.createHash('sha256').update(recomputedRootHashInput).digest('hex');
    const rootHashValid = recomputedRootHash === signature.root_hash;

    // Cryptographic verification
    let signatureValid = false;
    try {
      const verify = crypto.createVerify('RSA-SHA256');
      verify.update(signature.root_hash);
      verify.end();
      signatureValid = verify.verify(signature.certificate.public_key_pem, signature.signature_value, 'base64');
    } catch (e) {
      signatureValid = false;
    }

    // Check certificate expiry
    const now = new Date();
    const certValid = now >= new Date(signature.certificate.issued_at) && now <= new Date(signature.certificate.expires_at);

    // Final verification status
    const allFieldsValid = fieldStatus.every(f => f.status === 'VALID');
    const fullyVerified = allFieldsValid && rootHashValid && signatureValid && certValid && chainValid;

    // Filter response body: no user_id, actor_id, or internal metadata
    return res.status(200).json({
      success: true,
      data: {
        verified: fullyVerified,
        message: fullyVerified ? 'Dokumen terverifikasi 100% otentik' : 'Peringatan: Terdapat ketidaksesuaian atau manipulasi pada dokumen',
        document_id: document.id,
        jenis_surat: document.jenis_surat,
        pdf_url: `/api/verify/${document.id}/pdf`,
        download_url: `/api/verify/${document.id}/download`,
        fields: fieldStatus,
        verification_details: {
          all_fields_match: allFieldsValid,
          root_hash_match: rootHashValid,
          signature_valid: signatureValid,
          chain_valid: chainValid,
          certificate_status: certValid ? 'AKTIF' : 'EXPIRED'
        },
        certificate_info: {
          issued_to: signature.certificate.common_name,
          issuer: 'SiValidDoc Root CA',
          valid_from: signature.certificate.issued_at,
          valid_until: signature.certificate.expires_at
        }
      }
    });

  } catch (err) {
    next(err);
  }
};

exports.viewPdf = async (req, res, next) => {
  try {
    const { documentId } = req.params;
    const document = await prisma.document.findUnique({
      where: { id: documentId }
    });

    if (!document || !document.pdf_path) {
      return res.status(404).json({ success: false, message: 'Dokumen belum tersedia atau belum ditandatangani' });
    }

    const fs = require('fs');
    const path = require('path');
    const filePath = path.resolve(document.pdf_path);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, message: 'File fisik PDF tidak ditemukan di server' });
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="dokumen-${documentId}.pdf"`);
    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    next(err);
  }
};

exports.downloadPdf = async (req, res, next) => {
  try {
    const { documentId } = req.params;
    const document = await prisma.document.findUnique({
      where: { id: documentId }
    });

    if (!document || !document.pdf_path) {
      return res.status(404).json({ success: false, message: 'Dokumen belum tersedia atau belum ditandatangani' });
    }

    const fs = require('fs');
    const path = require('path');
    const filePath = path.resolve(document.pdf_path);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, message: 'File fisik PDF tidak ditemukan di server' });
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="VeriDoc-${document.jenis_surat}-${documentId.slice(0, 8)}.pdf"`);
    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    next(err);
  }
};
