const prisma = require('../config/prisma');
const { success } = require('../utils/response');
const AppError = require('../utils/AppError');
const notificationService = require('../services/notificationService');
const pushNotificationService = require('../services/pushNotificationService');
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
        user: { select: { id: true, name: true, email: true } },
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
        user: { select: { id: true, name: true, email: true } },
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
      // Push ke pemilik (non-blocking, Task 12.1A).
      void pushNotificationService
        .pushStatusChangeToUser(document.user_id, 'VERIFY_FORWARD', document.id)
        .catch(() => {});
    } else if (action === 'reject') {
      notificationService.notifyUser(document.user_id, {
        type: 'status_change',
        document_id: document.id,
        new_status: nextStatus,
        timestamp: new Date().toISOString(),
      });
      void pushNotificationService
        .pushStatusChangeToUser(document.user_id, 'VERIFY_REJECT', document.id)
        .catch(() => {});
    }

    return success(res, { document: updatedDoc }, 'Verifikasi permohonan berhasil diproses');
  } catch (err) {
    next(err);
  }
};

exports.bulkVerify = async (req, res, next) => {
  try {
    const { ids, action, reason } = req.body;
    const userId = req.user.id;

    if (!Array.isArray(ids) || ids.length === 0) {
      throw new AppError('Daftar ID permohonan wajib diisi', 400);
    }

    if (!['forward', 'reject'].includes(action)) {
      throw new AppError('Action harus berupa forward atau reject', 400);
    }

    if (action === 'reject' && (!reason || !reason.trim())) {
      throw new AppError('Alasan penolakan wajib diisi untuk penolakan masal', 400);
    }

    const nextStatus = action === 'forward' ? 'PENDING_TTD' : 'DITOLAK';
    const actionLabel = action === 'forward' ? 'VERIFY_FORWARD' : 'VERIFY_REJECT';
    const finalReason = action === 'reject' ? reason.trim() : null;

    const validDocs = await prisma.document.findMany({
      where: {
        id: { in: ids },
        status: 'PENDING_VERIFIKASI',
      },
      select: { id: true, user_id: true, status: true },
    });

    if (validDocs.length === 0) {
      return success(res, { processedCount: 0, updatedIds: [] }, 'Tidak ada permohonan berstatus PENDING_VERIFIKASI yang diproses');
    }

    const validIds = validDocs.map((d) => d.id);

    await prisma.document.updateMany({
      where: { id: { in: validIds } },
      data: {
        status: nextStatus,
        rejection_reason: finalReason,
      },
    });

    for (const doc of validDocs) {
      await createAuditLog({
        actorId: userId,
        action: actionLabel,
        entityType: 'document',
        entityId: doc.id,
        details: { reason: finalReason, previous_status: doc.status, new_status: nextStatus, is_bulk: true },
        ipAddress: req.headers['x-forwarded-for'] || req.ip,
      });

      if (action === 'forward') {
        notificationService.notifyRole('kaprodi', {
          type: 'status_change',
          document_id: doc.id,
          new_status: nextStatus,
          timestamp: new Date().toISOString(),
        });
        // Push ke pemilik per dokumen (non-blocking, Task 12.1A).
        void pushNotificationService
          .pushStatusChangeToUser(doc.user_id, actionLabel, doc.id)
          .catch(() => {});
      } else {
        notificationService.notifyUser(doc.user_id, {
          type: 'status_change',
          document_id: doc.id,
          new_status: nextStatus,
          timestamp: new Date().toISOString(),
        });
        void pushNotificationService
          .pushStatusChangeToUser(doc.user_id, actionLabel, doc.id)
          .catch(() => {});
      }
    }

    return success(res, { processedCount: validIds.length, updatedIds: validIds }, `${validIds.length} permohonan berhasil ${action === 'forward' ? 'diteruskan ke Kaprodi' : 'ditolak'}`);
  } catch (err) {
    next(err);
  }
};

exports.listStudents = async (req, res, next) => {
  try {
    const students = await prisma.user.findMany({
      where: { role: 'mahasiswa' },
      select: {
        id: true,
        name: true,
        email: true,
        created_at: true,
        documents: {
          select: {
            id: true,
            jenis_surat: true,
            status: true,
            created_at: true,
            data_fields: true,
          },
          orderBy: { created_at: 'desc' },
        },
      },
      orderBy: { name: 'asc' },
    });

    const studentList = students.map((s) => {
      const docs = s.documents || [];
      const latestDoc = docs[0];
      const nim = latestDoc?.data_fields?.nim || '-';
      const prodi = latestDoc?.data_fields?.program_studi || latestDoc?.data_fields?.prodi || '-';

      return {
        id: s.id,
        name: s.name,
        email: s.email,
        nim,
        prodi,
        totalApplications: docs.length,
        pendingCount: docs.filter((d) => d.status === 'PENDING_VERIFIKASI').length,
        approvedCount: docs.filter((d) => d.status === 'PENDING_TTD' || d.status === 'SELESAI').length,
        rejectedCount: docs.filter((d) => d.status === 'DITOLAK').length,
        latestStatus: latestDoc?.status || null,
        latestDate: latestDoc?.created_at || s.created_at,
      };
    });

    return success(res, { students: studentList });
  } catch (err) {
    next(err);
  }
};
