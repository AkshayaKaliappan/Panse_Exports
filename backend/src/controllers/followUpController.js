const prisma = require('../utils/prisma');
const { logActivity } = require('../utils/logger');
const { createNotification } = require('../utils/notificationHelper');
const { getNextId } = require('../utils/idGenerator');

async function resolveTechnicianEmployeeId(user) {
  if (user.employeeId) return user.employeeId;
  const emp = await prisma.employee.findFirst({
    where: {
      OR: [
        { name: user.fullName },
        { user: { userId: user.userId } }
      ]
    }
  });
  return emp ? emp.employeeId : null;
}

async function getFollowUps(req, res, next) {
  try {
    const {
      status = '',
      type = '', // 'overdue', 'upcoming', 'pending', 'completed'
      technicianId = '',
      search = '',
      page = 1,
      limit = 20
    } = req.query;

    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 20;
    const skip = (pageNum - 1) * limitNum;

    const srWhere = {
      isArchived: false
    };

    // Technician role restriction
    if (req.user.role === 'TECHNICIAN') {
      srWhere.technicianId = await resolveTechnicianEmployeeId(req.user);
    } else if (technicianId) {
      srWhere.technicianId = technicianId;
    }

    if (search.trim()) {
      const q = search.trim();
      srWhere.OR = [
        { serviceRequestId: { contains: q } },
        { issue: { contains: q } },
        { customer: { name: { contains: q } } },
        { customer: { phone: { contains: q } } },
        { installation: { is: { product: { contains: q } } } }
      ];
    }

    const where = {
      isCleared: false,
      serviceRequest: srWhere
    };

    if (status && ['PENDING', 'COMPLETED'].includes(status.toUpperCase())) {
      where.status = status.toUpperCase();
    }

    const now = new Date();
    const threeDaysAhead = new Date();
    threeDaysAhead.setDate(threeDaysAhead.getDate() + 3);

    if (type === 'overdue') {
      where.status = 'PENDING';
      where.serviceRequest = {
        ...srWhere,
        dueDate: { lt: now }
      };
    } else if (type === 'upcoming') {
      where.status = 'PENDING';
      where.serviceRequest = {
        ...srWhere,
        dueDate: { gte: now, lte: threeDaysAhead }
      };
    } else if (type === 'completed') {
      where.status = 'COMPLETED';
    } else if (type === 'pending') {
      where.status = 'PENDING';
    }

    const [total, followUps] = await Promise.all([
      prisma.followUp.count({ where }),
      prisma.followUp.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { updatedAt: 'desc' },
        include: {
          serviceRequest: {
            include: {
              customer: true,
              installation: true,
              technician: true
            }
          }
        }
      })
    ]);

    const enriched = followUps.map(flw => {
      const sr = flw.serviceRequest;
      const dueDate = new Date(sr.dueDate);
      // Completed task must NEVER appear as overdue
      const isOverdue = flw.status === 'PENDING' && dueDate < now;
      const isUpcoming = flw.status === 'PENDING' && dueDate >= now && dueDate <= threeDaysAhead;

      return {
        ...flw,
        isOverdue,
        isUpcoming
      };
    });

    return res.status(200).json({
      success: true,
      data: enriched,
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

async function updateFollowUpStatus(req, res, next) {
  try {
    const { id } = req.params;
    const { status, notes } = req.body;

    if (!status || !['PENDING', 'COMPLETED'].includes(status.toUpperCase())) {
      return res.status(400).json({ success: false, message: 'Status must be either PENDING or COMPLETED.' });
    }

    const newStatus = status.toUpperCase();

    const existing = await prisma.followUp.findFirst({
      where: {
        OR: [
          { followUpId: id },
          { id: isNaN(parseInt(id, 10)) ? -1 : parseInt(id, 10) }
        ]
      },
      include: {
        serviceRequest: {
          include: {
            customer: true,
            installation: true,
            technician: true
          }
        }
      }
    });

    if (!existing) {
      return res.status(404).json({ success: false, message: 'Follow-up not found.' });
    }

    // Role check: Technician can only update their own assigned tasks
    const techEmpId = req.user.role === 'TECHNICIAN' ? await resolveTechnicianEmployeeId(req.user) : null;
    if (req.user.role === 'TECHNICIAN' && existing.serviceRequest.technicianId !== techEmpId) {
      return res.status(403).json({ success: false, message: 'Forbidden. You can only update your assigned tasks.' });
    }

    const now = new Date();
    const updatedByName = `${req.user.fullName} (${req.user.role})`;
    const cleanNotes = notes && String(notes).trim() ? String(notes).trim() : null;

    // CRITICAL STATUS SYNCHRONIZATION:
    const targetSrStatus = newStatus === 'COMPLETED' ? 'COMPLETED' : 'PENDING';

    const srUpdateData = {
      status: targetSrStatus
    };

    if (newStatus === 'COMPLETED') {
      srUpdateData.completedAt = existing.serviceRequest.completedAt || now;
      srUpdateData.completedById = existing.serviceRequest.completedById || (req.user.employeeId || req.user.userId);
      srUpdateData.completedByName = existing.serviceRequest.completedByName || req.user.fullName;
      if (cleanNotes && !existing.serviceRequest.completionReview) {
        srUpdateData.completionReview = cleanNotes;
      }
    } else {
      srUpdateData.completedAt = null;
      srUpdateData.completedById = null;
      srUpdateData.completedByName = null;
    }

    const result = await prisma.$transaction(async (tx) => {
      const updatedFlw = await tx.followUp.update({
        where: { followUpId: existing.followUpId },
        data: {
          status: newStatus,
          lastUpdatedBy: updatedByName,
          lastUpdatedAt: now,
          notes: cleanNotes
            ? (existing.notes ? `${existing.notes}\n[${now.toLocaleDateString()}] ${cleanNotes}` : cleanNotes)
            : existing.notes
        }
      });

      const updatedSr = await tx.serviceRequest.update({
        where: { serviceRequestId: existing.serviceRequestId },
        data: srUpdateData,
        include: {
          customer: true,
          installation: true,
          technician: true
        }
      });

      return { updatedFlw, updatedSr };
    });

    await logActivity({
      userId: req.user.userId,
      action: 'UPDATE_FOLLOWUP_STATUS',
      description: `Task for ${existing.serviceRequestId} marked as ${newStatus} by ${req.user.fullName}. Synchronized with Service Request.`,
      entityType: 'FOLLOW_UP',
      entityId: existing.followUpId,
      ipAddress: req.ip
    });

    // In-app notification to Owner/Admin
    await createNotification({
      role: 'ADMIN',
      title: `Follow-up ${newStatus === 'COMPLETED' ? 'Completed' : 'Updated to Pending'}`,
      message: `Technician ${req.user.fullName} marked ${existing.serviceRequestId} (${existing.serviceRequest.customer.name}) as ${newStatus}.`,
      type: 'FOLLOW_UP',
      entityType: 'SERVICE_REQUEST',
      entityId: existing.serviceRequestId
    });

    return res.status(200).json({
      success: true,
      message: `Follow-up marked as ${newStatus}. Service Request synchronized.`,
      data: {
        followUp: result.updatedFlw,
        serviceRequest: result.updatedSr
      }
    });
  } catch (error) {
    next(error);
  }
}

async function addFollowUpNote(req, res, next) {
  try {
    const { id } = req.params;
    const { notes } = req.body;

    if (!notes || !notes.trim()) {
      return res.status(400).json({ success: false, message: 'Notes are required.' });
    }

    const existing = await prisma.followUp.findFirst({
      where: {
        OR: [
          { followUpId: id },
          { id: isNaN(parseInt(id, 10)) ? -1 : parseInt(id, 10) }
        ]
      },
      include: {
        serviceRequest: true
      }
    });

    if (!existing) {
      return res.status(404).json({ success: false, message: 'Follow-up not found.' });
    }

    const techEmpId = req.user.role === 'TECHNICIAN' ? await resolveTechnicianEmployeeId(req.user) : null;
    if (req.user.role === 'TECHNICIAN' && existing.serviceRequest.technicianId !== techEmpId) {
      return res.status(403).json({ success: false, message: 'Forbidden. You can only update your assigned tasks.' });
    }

    const now = new Date();
    const updatedByName = `${req.user.fullName} (${req.user.role})`;
    const updatedNotes = existing.notes ? `${existing.notes}\n[${now.toLocaleDateString()}] ${notes.trim()}` : notes.trim();

    const updated = await prisma.followUp.update({
      where: { followUpId: existing.followUpId },
      data: {
        notes: updatedNotes,
        lastUpdatedBy: updatedByName,
        lastUpdatedAt: now
      }
    });

    return res.status(200).json({
      success: true,
      message: 'Note added successfully.',
      data: updated
    });
  } catch (error) {
    next(error);
  }
}

async function clearAllFollowUps(req, res, next) {
  try {
    const result = await prisma.followUp.updateMany({
      where: { isCleared: false },
      data: { isCleared: true }
    });

    await logActivity({
      userId: req.user.userId,
      action: 'CLEAR_FOLLOWUPS',
      description: `Cleared ${result.count} follow-up records from Follow-up Management view while preserving Service Request history.`,
      entityType: 'FOLLOW_UP',
      ipAddress: req.ip
    });

    return res.status(200).json({
      success: true,
      message: 'All follow-up task records cleared successfully.',
      clearedCount: result.count
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getFollowUps,
  updateFollowUpStatus,
  addFollowUpNote,
  clearAllFollowUps
};
