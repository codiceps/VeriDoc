const prisma = require('../config/prisma');
const { success } = require('../utils/response');
const AppError = require('../utils/AppError');
const signingService = require('../services/signingService');

exports.listPendingTTD = async (req, res, next) => {
  try {
    const documents = await prisma.document.findMany({
      where: { status: 'PENDING_TTD' },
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

    await prisma.auditLog.create({
      data: {
        actor_id: userId,
        action: 'SIGN_APPROVE',
        entity_type: 'document',
        entity_id: id,
        details: { new_status: 'SELESAI', previous_status: document.status },
        ip_address: req.ip,
      },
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

    if (!reason || reason.trim() === '') {
      throw new AppError('Alasan penolakan wajib diisi', 400);
    }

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

    await prisma.auditLog.create({
      data: {
        actor_id: userId,
        action: 'SIGN_REJECT',
        entity_type: 'document',
        entity_id: id,
        details: { reason: finalReason, new_status: 'DITOLAK', previous_status: document.status },
        ip_address: req.ip,
      },
    });

    return success(res, { document: updatedDoc }, 'Permohonan berhasil ditolak');
  } catch (err) {
    next(err);
  }
};
