const prisma = require('../config/prisma');
const { success } = require('../utils/response');
const AppError = require('../utils/AppError');

exports.listPending = async (req, res, next) => {
  try {
    const documents = await prisma.document.findMany({
      where: { status: 'PENDING_VERIFIKASI' },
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

exports.detail = async (req, res, next) => {
  try {
    const { id } = req.params;

    const document = await prisma.document.findUnique({
      where: { id },
      include: {
        user: { select: { name: true, email: true } },
      },
    });

    if (!document) {
      throw new AppError('Permohonan tidak ditemukan', 404);
    }

    const auditLogs = await prisma.auditLog.findMany({
      where: { entity_type: 'document', entity_id: id },
      orderBy: { timestamp: 'asc' },
      include: {
        actor: { select: { name: true, role: true } },
      },
    });

    return success(res, { document, timeline: auditLogs });
  } catch (err) {
    next(err);
  }
};

exports.verify = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { action, reason } = req.body;
    const userId = req.user.id;

    if (!['forward', 'reject'].includes(action)) {
      throw new AppError('Action tidak valid (harus forward atau reject)', 400);
    }

    if (action === 'reject' && (!reason || reason.trim() === '')) {
      throw new AppError('Alasan penolakan wajib diisi', 400);
    }

    const document = await prisma.document.findUnique({ where: { id } });
    if (!document) {
      throw new AppError('Permohonan tidak ditemukan', 404);
    }

    if (document.status !== 'PENDING_VERIFIKASI') {
      throw new AppError('Permohonan tidak dalam status PENDING_VERIFIKASI', 400);
    }

    let nextStatus = '';
    let actionLabel = '';
    let finalReason = null;

    if (action === 'forward') {
      nextStatus = 'PENDING_TTD';
      actionLabel = 'VERIFY_FORWARD';
    } else if (action === 'reject') {
      nextStatus = 'DITOLAK';
      actionLabel = 'VERIFY_REJECT';
      finalReason = reason.trim();
    }

    const updatedDoc = await prisma.document.update({
      where: { id },
      data: {
        status: nextStatus,
        rejection_reason: finalReason,
      },
    });

    await prisma.auditLog.create({
      data: {
        actor_id: userId,
        action: actionLabel,
        entity_type: 'document',
        entity_id: id,
        details: { reason: finalReason, previous_status: document.status, new_status: nextStatus },
        ip_address: req.ip,
      },
    });

    return success(res, { document: updatedDoc }, 'Verifikasi permohonan berhasil diproses');
  } catch (err) {
    next(err);
  }
};
