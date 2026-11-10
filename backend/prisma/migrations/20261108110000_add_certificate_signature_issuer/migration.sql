-- Konsolidasi rantai sertifikat (K10): simpan identitas penerbit dan tanda
-- tangan root CA atas sertifikat ini (format kanonik generateSignedCert di
-- prisma/seed.js: JSON {serial, commonName, issuerSerial, publicKey, validFrom, validTo}).
-- Kolom nullable agar self-signed root CA dapat mengisi serialnya sendiri
-- (tanpa self-reference FK pada kolom id).
ALTER TABLE "certificates" ADD COLUMN "signature_issuer" TEXT;
ALTER TABLE "certificates" ADD COLUMN "issuer_signature" TEXT;

-- Sertifikat tanda tangan (penerbit = root CA via root_ca_id)
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_signature_issuer_fkey"
  FOREIGN KEY ("signature_issuer") REFERENCES "root_ca"("serial_number")
  ON DELETE RESTRICT ON UPDATE CASCADE;
