const prisma = require('../config/prisma');

async function createAuditLog({ actorId, action, entityType, entityId, details, ipAddress }) {
  try {
    await prisma.auditLog.create({
      data: {
        actor_id: actorId || null,
        action,
        entity_type: entityType,
        entity_id: entityId,
        details: details || {},
        ip_address: ipAddress || null,
      },
    });
  } catch (error) {
    console.error('Failed to create audit log:', error);
    // We don't want audit log failures to crash the main transaction/request, 
    // so we just catch and log it to the server console.
  }
}

module.exports = {
  createAuditLog,
};
