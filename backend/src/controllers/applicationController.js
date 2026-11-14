const prisma = require('../config/prisma');
const { success } = require('../utils/response');
const AppError = require('../utils/AppError');
const notificationService = require('../services/notificationService');
const { createAuditLog } = require('../utils/auditLogger');

exports.create = async (req, res, next) => {
  try {
    const { jenis_surat, data_fields } = req.body;
    const userId = req.user.id;

    const files = (req.files || []).map((f) => ({
      originalName: f.originalname,
      path: `uploads/${f.filename}`,
      mimetype: f.mimetype,
      size: f.size,
    }));

    const payload = {
      ...data_fields,
      uploaded_files: files,
    };

    const document = await prisma.document.create({
      data: {
        user_id: userId,
        jenis_surat,
        status: 'PENDING_VERIFIKASI',
        data_fields: payload,
        field_hashes: {},
      },
    });

    await createAuditLog({
      actorId: userId,
      action: 'SUBMIT',
      entityType: 'document',
      entityId: document.id,
      details: { jenis_surat },
      ipAddress: req.headers['x-forwarded-for'] || req.ip,
    });

    notificationService.notifyRole('baak', {
      type: 'status_change',
      document_id: document.id,
      new_status: document.status,
      timestamp: document.created_at,
    });

    return success(res, {
      id: document.id,
      jenis_surat: document.jenis_surat,
      status: document.status,
      data_fields: document.data_fields,
      created_at: document.created_at,
    }, 'Permohonan berhasil dibuat', 201);
  } catch (err) {
    next(err);
  }
};

const PAGE_DEFAULT = 1;
const LIMIT_DEFAULT = 20;
const LIMIT_MAX = 50;

function parsePagination(query) {
  const hasPage = query.page !== undefined;
  const hasLimit = query.limit !== undefined;
  if (!hasPage && !hasLimit) return null;

  const page = hasPage ? Number.parseInt(query.page, 10) : PAGE_DEFAULT;
  const limit = hasLimit ? Number.parseInt(query.limit, 10) : LIMIT_DEFAULT;
  if (!Number.isInteger(page) || page < 1) {
    throw new AppError('Parameter page tidak valid', 400);
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > LIMIT_MAX) {
    throw new AppError('Parameter limit tidak valid (1-50)', 400);
  }
  return { page, limit };
}

exports.list = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const pagination = parsePagination(req.query);

    const baseQuery = {
      where: { user_id: userId },
      select: {
        id: true,
        jenis_surat: true,
        status: true,
        data_fields: true,
        rejection_reason: true,
        created_at: true,
        updated_at: true,
      },
    };

    /*
     * Mode tanpa paginasi: jalur lama persis (kompatibel mundur untuk web
     * ApplicationList/DashboardMahasiswa dan klien lama).
     */
    if (!pagination) {
      const documents = await prisma.document.findMany({
        ...baseQuery,
        orderBy: { created_at: 'desc' },
      });
      return success(res, { documents });
    }

    /*
     * Mode paginasi (?page dan/atau ?limit): urutan deterministik
     * created_at lalu id (penyangga item created_at sama), total via count
     * dalam satu transaksi.
     */
    const { page, limit } = pagination;
    const [documents, total] = await prisma.$transaction([
      prisma.document.findMany({
        ...baseQuery,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.document.count({ where: { user_id: userId } }),
    ]);

    return success(res, {
      documents,
      pagination: {
        total,
        page,
        limit,
        hasMore: page * limit < total,
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.detail = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;

    const document = await prisma.document.findUnique({
      where: { id },
      select: {
        id: true,
        user_id: true,
        jenis_surat: true,
        status: true,
        data_fields: true,
        field_hashes: true,
        rejection_reason: true,
        pdf_path: true,
        created_at: true,
        updated_at: true,
      },
    });

    if (!document) {
      throw new AppError('Permohonan tidak ditemukan', 404);
    }

    if (document.user_id !== userId) {
      throw new AppError('Forbidden', 403);
    }

    const { user_id, field_hashes, ...safeDoc } = document;

    /*
     * Bukti keamanan (Task 11.4) — dibangun dengan daftar eksplisit, HANYA
     * untuk pemilik dokumen berstatus SELESAI; selain itu tidak ada (bukan
     * error). Yang diikutkan HANYA: hash per field, root hash, nama algoritma,
     * nama penandatangan (dari sertifikat yang benar-benar dipakai lewat
     * relasi signature → certificate; bila lebih dari satu, yang TERBARU
     * berdasarkan signed_at), dan waktu tanda tangan. TIDAK diikutkan:
     * signature_value, public_key_pem, kunci (privat/terenkripsi/ENCRYPTION_KEY
     * /salt/iv), path berkas kunci, path PDF server, qr_code_data, data audit.
     */
    let security = null;
    if (document.status === 'SELESAI') {
      const signature = await prisma.signature.findFirst({
        where: { document_id: id },
        orderBy: { signed_at: 'desc' },
        select: {
          root_hash: true,
          signed_at: true,
          certificate: { select: { common_name: true } },
        },
      });

      const fieldHashes = Array.isArray(field_hashes) ? field_hashes : null;
      if (fieldHashes && fieldHashes.length > 0 && signature) {
        security = {
          root_hash: signature.root_hash,
          hash_algorithm: 'SHA-256',
          signature_algorithm: 'RSA-SHA256',
          signed_by: signature.certificate?.common_name ?? null,
          signed_at: signature.signed_at,
        };
      }
    }

    const safeDocWithProof = {
      ...safeDoc,
      field_hashes: document.status === 'SELESAI' && Array.isArray(field_hashes) && field_hashes.length > 0 ? field_hashes : null,
      security,
    };

    const auditLogs = await prisma.auditLog.findMany({
      where: { entity_type: 'document', entity_id: id },
      orderBy: { timestamp: 'asc' },
      select: {
        action: true,
        details: true,
        timestamp: true,
      },
    });

    return success(res, { document: safeDocWithProof, timeline: auditLogs });
  } catch (err) {
    next(err);
  }
};

exports.download = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;

    const document = await prisma.document.findUnique({
      where: { id },
      select: {
        id: true,
        user_id: true,
        status: true,
        pdf_path: true,
      },
    });

    if (!document) {
      throw new AppError('Permohonan tidak ditemukan', 404);
    }

    if (document.user_id !== userId) {
      throw new AppError('Forbidden', 403);
    }

    if (document.status !== 'SELESAI') {
      return res.status(400).json({
        success: false,
        message: 'Dokumen belum tersedia untuk diunduh',
      });
    }

    if (!document.pdf_path) {
      return res.status(400).json({
        success: false,
        message: 'Dokumen sedang diproses',
      });
    }

    const path = require('path');
    const fullPath = path.resolve(document.pdf_path);

    await createAuditLog({
      actorId: userId,
      action: 'DOWNLOAD',
      entityType: 'document',
      entityId: document.id,
      details: { pdf_path: document.pdf_path },
      ipAddress: req.headers['x-forwarded-for'] || req.ip,
    });

    return res.download(fullPath);
  } catch (err) {
    next(err);
  }
};
exports.getFile = async (req, res, next) => {
  try {
    const { id, filename } = req.params;
    const userId = req.user.id;
    const role = req.user.role;

    const document = await prisma.document.findUnique({ where: { id } });
    if (!document) {
      throw new AppError('Permohonan tidak ditemukan', 404);
    }

    if (role === 'mahasiswa' && document.user_id !== userId) {
      throw new AppError('Forbidden', 403);
    }

    /*
     * Pertahanan 1 — whitelist nama berkas. Validasi SETELAH decode (Express sudah
     * mendekode params) dan SEBELUM dipakai di path. Tolak selain [A-Za-z0-9._-],
     * serta '/', '\\', '..', dan byte NUL (poison null-byte).
     */
    const NAME_RE = /^[A-Za-z0-9._-]+$/;
    if (!NAME_RE.test(filename) || filename.includes('/') || filename.includes('\\')
      || filename.includes('..') || filename.includes('\u0000')) {
      throw new AppError('Nama berkas tidak valid', 400);
    }

    /*
     * Pertahanan 2 — berkas harus benar-benar milik dokumen :id (metadata
     * data_fields.uploaded_files), bukan sekadar ada di uploads/.
     */
    const meta = (document.data_fields || {}).uploaded_files || [];
    const owned = Array.isArray(meta) && meta.some((f) => typeof f?.path === 'string'
      && f.path.replace(/^uploads[/\\]+/, '') === filename);
    if (!owned) {
      throw new AppError('Berkas tidak ditemukan pada permohonan ini', 404);
    }

    /*
     * Pertahanan 3 — containment check: hasil path.resolve wajib tetap di dalam
     * UPLOADS_DIR. Whitelist membuat ini redundan, dipertahankan sebagai jaring
     * pengaman bila validasi nama berubah di masa depan.
     */
    const path = require('path');
    const fs = require('fs');
    const UPLOADS_DIR = path.resolve('uploads');
    const fullPath = path.resolve(UPLOADS_DIR, filename);
    if (!fullPath.startsWith(UPLOADS_DIR + path.sep)) {
      throw new AppError('Akses berkas di luar direktori uploads tidak diizinkan', 403);
    }

    if (!fs.existsSync(fullPath)) {
      throw new AppError('File tidak ditemukan', 404);
    }

    return res.sendFile(fullPath);
  } catch (err) {
    next(err);
  }
};
