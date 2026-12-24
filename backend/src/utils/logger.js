const prisma = require('./prisma');

async function logActivity({ userId = null, action, description, entityType, entityId = null, ipAddress = null }) {
  try {
    await prisma.activityLog.create({
      data: {
        userId,
        action,
        description,
        entityType,
        entityId: entityId ? String(entityId) : null,
        ipAddress
      }
    });
  } catch (error) {
    console.error('Failed to write activity log:', error.message);
  }
}

module.exports = {
  logActivity
};

