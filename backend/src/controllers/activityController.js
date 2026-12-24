const prisma = require('../utils/prisma');

async function getActivityLogs(req, res, next) {
  try {
    const { page = 1, limit = 30, entityType = '' } = req.query;
    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 30;
    const skip = (pageNum - 1) * limitNum;

    const where = {};
    if (entityType) {
      where.entityType = entityType.toUpperCase();
    }

    const [total, logs] = await Promise.all([
      prisma.activityLog.count({ where }),
      prisma.activityLog.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { createdAt: 'desc' },
        include: {
          user: {
            select: {
              fullName: true,
              role: true,
              username: true
            }
          }
        }
      })
    ]);

    return res.status(200).json({
      success: true,
      data: logs,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum)
      }
    });
  } catch (error) {
    next(error);
  }
}

async function clearActivityLogs(req, res, next) {
  try {
    const result = await prisma.activityLog.deleteMany({});
    return res.status(200).json({
      success: true,
      message: 'All activity history cleared successfully.',
      deletedCount: result.count
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getActivityLogs,
  clearActivityLogs
};

