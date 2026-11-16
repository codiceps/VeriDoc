const prisma = require('../config/prisma');
const { success } = require('../utils/response');
const AppError = require('../utils/AppError');
const signingService = require('../services/signingService');
const notificationService = require('../services/notificationService');
const pushNotificationService = require('../services/pushNotificationService');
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
      where: {
        entity_type: 'document',
        entity_id: id,
      },
      orderBy: { timestamp: 'asc' },
      include: {
        actor: { select: { id: true, name: true, role: true } },
      },
    });

    return success(res, { document, timeline: auditLogs });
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

    // Push ke pemilik (non-blocking, Task 12.1A).
    void pushNotificationService
      .pushStatusChangeToUser(document.user_id, 'SIGN_APPROVE', document.id)
      .catch(() => {});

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

    // Push ke pemilik (non-blocking, Task 12.1A).
    void pushNotificationService
      .pushStatusChangeToUser(document.user_id, 'SIGN_REJECT', document.id)
      .catch(() => {});

    return success(res, { document: updatedDoc }, 'Permohonan berhasil ditolak');
  } catch (err) {
    next(err);
  }
};

exports.bulkApprove = async (req, res, next) => {
  try {
    const { ids } = req.body;
    const userId = req.user.id;

    if (!Array.isArray(ids) || ids.length === 0) {
      throw new AppError('Daftar ID permohonan wajib diisi', 400);
    }

    const validDocs = await prisma.document.findMany({
      where: {
        id: { in: ids },
        status: 'PENDING_TTD',
      },
    });

    if (validDocs.length === 0) {
      return success(res, { processedCount: 0, updatedIds: [] }, 'Tidak ada permohonan berstatus PENDING_TTD yang diproses');
    }

    const updatedIds = [];
    for (const doc of validDocs) {
      try {
        const signResult = await signingService.signDocument(doc.id, userId);
        await prisma.document.update({
          where: { id: doc.id },
          data: {
            status: 'SELESAI',
            pdf_path: signResult.pdf_path,
          },
        });

        await createAuditLog({
          actorId: userId,
          action: 'SIGN_APPROVE',
          entityType: 'document',
          entityId: doc.id,
          details: { new_status: 'SELESAI', previous_status: doc.status, is_bulk: true },
          ipAddress: req.headers['x-forwarded-for'] || req.ip,
        });

        notificationService.notifyUser(doc.user_id, {
          type: 'status_change',
          document_id: doc.id,
          new_status: 'SELESAI',
          timestamp: new Date().toISOString(),
        });

        // Push ke pemilik per dokumen (non-blocking, Task 12.1A).
        void pushNotificationService
          .pushStatusChangeToUser(doc.user_id, 'SIGN_APPROVE', doc.id)
          .catch(() => {});

        updatedIds.push(doc.id);
      } catch (signErr) {
        console.error(`Gagal menandatangani dokumen ${doc.id}:`, signErr);
      }
    }

    return success(res, { processedCount: updatedIds.length, updatedIds }, `${updatedIds.length} permohonan berhasil ditandatangani`);
  } catch (err) {
    next(err);
  }
};

exports.bulkReject = async (req, res, next) => {
  try {
    const { ids, reason } = req.body;
    const userId = req.user.id;

    if (!Array.isArray(ids) || ids.length === 0) {
      throw new AppError('Daftar ID permohonan wajib diisi', 400);
    }

    if (!reason || !reason.trim()) {
      throw new AppError('Alasan penolakan / pengembalian wajib diisi', 400);
    }

    const finalReason = reason.trim();

    const validDocs = await prisma.document.findMany({
      where: {
        id: { in: ids },
        status: 'PENDING_TTD',
      },
    });

    if (validDocs.length === 0) {
      return success(res, { processedCount: 0, updatedIds: [] }, 'Tidak ada permohonan berstatus PENDING_TTD yang diproses');
    }

    const validIds = validDocs.map((d) => d.id);

    await prisma.document.updateMany({
      where: { id: { in: validIds } },
      data: {
        status: 'DITOLAK',
        rejection_reason: finalReason,
      },
    });

    for (const doc of validDocs) {
      await createAuditLog({
        actorId: userId,
        action: 'SIGN_REJECT',
        entityType: 'document',
        entityId: doc.id,
        details: { reason: finalReason, previous_status: doc.status, new_status: 'DITOLAK', is_bulk: true },
        ipAddress: req.headers['x-forwarded-for'] || req.ip,
      });

      notificationService.notifyUser(doc.user_id, {
        type: 'status_change',
        document_id: doc.id,
        new_status: 'DITOLAK',
        timestamp: new Date().toISOString(),
      });

      // Push ke pemilik per dokumen (non-blocking, Task 12.1A).
      void pushNotificationService
        .pushStatusChangeToUser(doc.user_id, 'SIGN_REJECT', doc.id)
        .catch(() => {});
    }

    return success(res, { processedCount: validIds.length, updatedIds: validIds }, `${validIds.length} permohonan berhasil dikembalikan/ditolak`);
  } catch (err) {
    next(err);
  }
};

exports.getCertificate = async (req, res, next) => {
  try {
    const userId = req.user.id;
    let cert = await prisma.certificate.findFirst({
      where: { user_id: userId },
      include: {
        root_ca: {
          select: {
            common_name: true,
            organization: true,
            serial_number: true,
            valid_from: true,
            valid_to: true,
          },
        },
      },
    });

    if (!cert) {
      cert = await prisma.certificate.findFirst({
        where: { status: 'AKTIF' },
        include: {
          root_ca: {
            select: {
              common_name: true,
              organization: true,
              serial_number: true,
              valid_from: true,
              valid_to: true,
            },
          },
        },
      });
    }

    return success(res, { certificate: cert || null });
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
        pendingCount: docs.filter((d) => d.status === 'PENDING_TTD').length,
        signedCount: docs.filter((d) => d.status === 'SELESAI').length,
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
