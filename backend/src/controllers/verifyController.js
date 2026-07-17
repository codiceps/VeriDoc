const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const crypto = require('crypto');

exports.verifyDocument = async (req, res, next) => {
  try {
    const { documentId } = req.params;
    console.log("Verify called with documentId:", documentId);

    // 1. Fetch document and related signature and certificate
    const document = await prisma.document.findUnique({
      where: { id: documentId },
      include: {
        signature: {
          include: {
            certificate: true
          }
        }
      }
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
    const certValid = now >= new Date(signature.certificate.valid_from) && now <= new Date(signature.certificate.valid_until);

    // Final verification status
    const allFieldsValid = fieldStatus.every(f => f.status === 'VALID');
    const fullyVerified = allFieldsValid && rootHashValid && signatureValid && certValid;

    // Filter response body: no user_id, actor_id, or internal metadata
    return res.status(200).json({
      success: true,
      data: {
        verified: fullyVerified,
        message: fullyVerified ? 'Dokumen terverifikasi 100% otentik' : 'Peringatan: Terdapat ketidaksesuaian atau manipulasi pada dokumen',
        document_id: document.id,
        jenis_surat: document.jenis_surat,
        fields: fieldStatus,
        verification_details: {
          all_fields_match: allFieldsValid,
          root_hash_match: rootHashValid,
          signature_valid: signatureValid,
          certificate_status: certValid ? 'AKTIF' : 'EXPIRED'
        },
        certificate_info: {
          issued_to: signature.certificate.issued_to,
          issuer: signature.certificate.issuer,
          valid_from: signature.certificate.valid_from,
          valid_until: signature.certificate.valid_until
        }
      }
    });

  } catch (err) {
    next(err);
  }
};
