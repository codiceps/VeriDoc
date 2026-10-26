const prisma = require('../config/prisma');
const { success } = require('../utils/response');
const AppError = require('../utils/AppError');
const notificationService = require('../services/notificationService');
const { createAuditLog } = require('../utils/auditLogger');

exports.listPending = async (req, res, next) => {
  try {
    const { status } = req.query;
    let where = { status: 'PENDING_VERIFIKASI' };

    if (status === 'all') {
      where = {};
    } else if (status === 'pending' || status === 'PENDING_VERIFIKASI') {
      where = { status: 'PENDING_VERIFIKASI' };
    } else if (status === 'approved') {
      where = { status: { in: ['PENDING_TTD', 'SELESAI'] } };
    } else if (status === 'rejected' || status === 'DITOLAK') {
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

    await createAuditLog({
      actorId: userId,
      action: actionLabel,
      entityType: 'document',
      entityId: id,
      details: { reason: finalReason, previous_status: document.status, new_status: nextStatus },
      ipAddress: req.headers['x-forwarded-for'] || req.ip,
    });

    if (action === 'forward') {
      notificationService.notifyRole('kaprodi', {
        type: 'status_change',
        document_id: document.id,
        new_status: nextStatus,
        timestamp: new Date().toISOString(),
      });
    } else if (action === 'reject') {
      notificationService.notifyUser(document.user_id, {
        type: 'status_change',
        document_id: document.id,
        new_status: nextStatus,
        timestamp: new Date().toISOString(),
      });
    }

    return success(res, { document: updatedDoc }, 'Verifikasi permohonan berhasil diproses');
  } catch (err) {
    next(err);
  }
};
