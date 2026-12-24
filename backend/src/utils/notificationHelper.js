const prisma = require('./prisma');
const { getNextId } = require('./idGenerator');

async function createNotification({
  userId = null,
  role = null,
  title,
  message,
  type,
  entityType = null,
  entityId = null
}) {
  try {
    const notificationId = await getNextId('notification', 'NOTIF', 'notificationId');
    const notif = await prisma.notification.create({
      data: {
        notificationId,
        userId,
        role,
        title,
        message,
        type,
        entityType,
        entityId: entityId ? String(entityId) : null,
        isRead: false
      }
    });
    return notif;
  } catch (error) {
    console.error('Failed to create in-app notification:', error.message);
  }
}

module.exports = {
  createNotification
};

