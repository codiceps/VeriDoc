const { body, validationResult } = require('express-validator');
const AppError = require('../utils/AppError');
const sanitizeHtml = require('sanitize-html');

const SURAT_AKTIF_FIELDS = {
  nama_lengkap: { type: 'string', required: true },
  nim: { type: 'string', required: true },
  program_studi: { type: 'string', required: true },
  semester: { type: 'string', required: true },
  tahun_akademik: { type: 'string', required: true },
  tujuan: { type: 'string', required: true },
};

const SKL_FIELDS = {
  nama_lengkap: { type: 'string', required: true },
  nim: { type: 'string', required: true },
  program_studi: { type: 'string', required: true },
  tanggal_lulus: { type: 'string', required: true },
  ipk: { type: 'string', required: true },
  no_ijazah: { type: 'string', required: false },
};

const FIELD_SCHEMAS = {
  surat_aktif_kuliah: SURAT_AKTIF_FIELDS,
  skl: SKL_FIELDS,
};

const validateJenisSurat = body('jenis_surat')
  .isIn(['surat_aktif_kuliah', 'skl'])
  .withMessage('Jenis surat harus surat_aktif_kuliah atau skl');

const validateDataFields = (req, _res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const messages = errors.array().map((e) => e.msg);
    throw new AppError('Validasi gagal', 400, messages);
  }

  let { jenis_surat, data_fields } = req.body;

  if (!jenis_surat) {
    throw new AppError('Jenis surat wajib diisi', 400);
  }

  if (typeof data_fields === 'string') {
    try {
      data_fields = JSON.parse(data_fields);
      req.body.data_fields = data_fields;
    } catch {
      throw new AppError('Data fields harus berupa JSON yang valid', 400);
    }
  }

  if (!data_fields || typeof data_fields !== 'object' || Array.isArray(data_fields)) {
    throw new AppError('Data fields wajib dikirim sebagai object JSON', 400);
  }

  const schema = FIELD_SCHEMAS[jenis_surat];
  if (!schema) {
    throw new AppError('Jenis surat tidak dikenal', 400);
  }

  const errorsList = [];

  for (const [field, rules] of Object.entries(schema)) {
    if (rules.required && (data_fields[field] === undefined || data_fields[field] === null || data_fields[field] === '')) {
      errorsList.push(`Field ${field} wajib diisi untuk ${jenis_surat}`);
    }
    if (data_fields[field] !== undefined && data_fields[field] !== null && data_fields[field] !== '') {
      if (rules.type === 'string' && typeof data_fields[field] !== 'string') {
        errorsList.push(`Field ${field} harus berupa teks`);
      } else if (rules.type === 'string' && typeof data_fields[field] === 'string') {
        // Sanitize string fields
        data_fields[field] = sanitizeHtml(data_fields[field], {
          allowedTags: [], // Strip all tags
          allowedAttributes: {} // Strip all attributes
        });
      }
    }
  }

  if (errorsList.length > 0) {
    throw new AppError('Validasi data_fields gagal', 400, errorsList);
  }

  next();
};

module.exports = { validateJenisSurat, validateDataFields, FIELD_SCHEMAS };
