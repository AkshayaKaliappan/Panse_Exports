const prisma = require('../utils/prisma');

function buildUserNotificationWhere(user) {
  const roleOrConditions = [
    { userId: user.userId }
  ];

  if (user.role === 'OWNER' || user.role === 'ADMIN') {
    roleOrConditions.push(
      { userId: null, role: null },
      { userId: null, role: 'ADMIN' },
      { userId: null, role: 'OWNER' }
    );
  } else {
    roleOrConditions.push({ userId: null, role: user.role });
  }

  return {
    OR: roleOrConditions,
    dismissals: {
      none: {
        userId: user.userId
      }
    }
  };
}

async function getNotifications(req, res, next) {
  try {
    const user = req.user;
    const { limit = 30 } = req.query;
    const where = buildUserNotificationWhere(user);

    const [notifications, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where,
        take: parseInt(limit, 10) || 30,
        orderBy: { createdAt: 'desc' }
      }),
      prisma.notification.count({
        where: {
          ...where,
          isRead: false
        }
      })
    ]);

    return res.status(200).json({
      success: true,
      data: notifications,
      unreadCount
    });
  } catch (error) {
    next(error);
  }
}

async function markAsRead(req, res, next) {
  try {
    const { id } = req.params;
    const scopeWhere = buildUserNotificationWhere(req.user);

    await prisma.notification.updateMany({
      where: {
        AND: [
          scopeWhere,
          {
            OR: [
              { notificationId: id },
              { id: isNaN(parseInt(id, 10)) ? -1 : parseInt(id, 10) }
            ]
          }
        ]
      },
      data: { isRead: true }
    });

    return res.status(200).json({
      success: true,
      message: 'Notification marked as read.'
    });
  } catch (error) {
    next(error);
  }
}

async function markAllAsRead(req, res, next) {
  try {
    const where = buildUserNotificationWhere(req.user);

    await prisma.notification.updateMany({
      where: {
        ...where,
        isRead: false
      },
      data: { isRead: true }
    });

    return res.status(200).json({
      success: true,
      message: 'All notifications marked as read.'
    });
  } catch (error) {
    next(error);
  }
}

async function clearAllNotifications(req, res, next) {
  try {
    const user = req.user;
    const scopeWhere = buildUserNotificationWhere(user);

    await prisma.$transaction(async (tx) => {
      // Find all currently visible broadcast notifications for this user (userId is null)
      const visibleShared = await tx.notification.findMany({
        where: {
          ...scopeWhere,
          userId: null
        },
        select: { notificationId: true }
      });

      if (visibleShared.length > 0) {
        await tx.notificationDismissal.createMany({
          data: visibleShared.map((n) => ({
            notificationId: n.notificationId,
            userId: user.userId
          })),
          skipDuplicates: true
        });
      }

      // Delete notifications explicitly owned by this user
      await tx.notification.deleteMany({
        where: { userId: user.userId }
      });
    });

    return res.status(200).json({
      success: true,
      message: 'All notifications cleared successfully.'
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getNotifications,
  markAsRead,
  markAllAsRead,
  clearAllNotifications
};
