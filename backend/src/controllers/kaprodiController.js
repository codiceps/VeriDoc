const prisma = require('../config/prisma');
const { success } = require('../utils/response');
const AppError = require('../utils/AppError');
const signingService = require('../services/signingService');
const notificationService = require('../services/notificationService');
const { createAuditLog } = require('../utils/auditLogger');

exports.listPendingTTD = async (req, res, next) => {
  try {
    const { status } = req.query;
    let where = { status: 'PENDING_TTD' };

    if (status === 'all') {
      where = { status: { in: ['PENDING_TTD', 'SELESAI', 'DITOLAK'] } };
    } else if (status === 'pending' || status === 'PENDING_TTD') {
      where = { status: 'PENDING_TTD' };
    } else if (status === 'signed' || status === 'SELESAI') {
      where = { status: 'SELESAI' };
    } else if (status === 'returned' || status === 'rejected' || status === 'DITOLAK') {
      where = { status: 'DITOLAK' };
    } else if (['PENDING_VERIFIKASI', 'PENDING_TTD', 'SELESAI', 'DITOLAK'].includes(status)) {
      where = { status };
    }

    const documents = await prisma.document.findMany({
      where,
      orderBy: { created_at: 'desc' },
      include: {
        user: { select: { name: true, email: true } },
      },
    });

    return success(res, { documents });
  } catch (err) {
    next(err);
  }
};

exports.approve = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const document = await prisma.document.findUnique({ where: { id } });
    if (!document) {
      throw new AppError('Permohonan tidak ditemukan', 404);
    }

    if (document.status !== 'PENDING_TTD') {
      throw new AppError('Permohonan tidak dalam status PENDING_TTD', 400);
    }

    // Call real signing service
    const signResult = await signingService.signDocument(id, userId);

    const updatedDoc = await prisma.document.update({
      where: { id },
      data: {
        status: 'SELESAI',
        pdf_path: signResult.pdf_path
      },
    });

    await createAuditLog({
      actorId: userId,
      action: 'SIGN_APPROVE',
      entityType: 'document',
      entityId: id,
      details: { new_status: 'SELESAI', previous_status: document.status },
      ipAddress: req.headers['x-forwarded-for'] || req.ip,
    });

    notificationService.notifyUser(document.user_id, {
      type: 'status_change',
      document_id: document.id,
      new_status: 'SELESAI',
      timestamp: new Date().toISOString(),
    });

    return success(res, { 
      document: updatedDoc,
      root_hash: signResult.root_hash,
      signature: signResult.signature
    }, 'Permohonan berhasil disetujui dan ditandatangani');
  } catch (err) {
    next(err);
  }
};

exports.reject = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;
    const userId = req.user.id;

    const document = await prisma.document.findUnique({ where: { id } });
    if (!document) {
      throw new AppError('Permohonan tidak ditemukan', 404);
    }

    if (document.status !== 'PENDING_TTD') {
      throw new AppError('Permohonan tidak dalam status PENDING_TTD', 400);
    }

    const finalReason = reason.trim();

    const updatedDoc = await prisma.document.update({
      where: { id },
      data: {
        status: 'DITOLAK',
        rejection_reason: finalReason,
      },
    });

    await createAuditLog({
      actorId: userId,
      action: 'SIGN_REJECT',
      entityType: 'document',
      entityId: id,
      details: { reason: finalReason, new_status: 'DITOLAK', previous_status: document.status },
      ipAddress: req.headers['x-forwarded-for'] || req.ip,
    });

    notificationService.notifyUser(document.user_id, {
      type: 'status_change',
      document_id: document.id,
      new_status: 'DITOLAK',
      timestamp: new Date().toISOString(),
    });

    return success(res, { document: updatedDoc }, 'Permohonan berhasil ditolak');
  } catch (err) {
    next(err);
  }
};
