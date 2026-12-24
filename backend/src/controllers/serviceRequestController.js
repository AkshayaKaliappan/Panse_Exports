const prisma = require('../utils/prisma');
const { getNextId } = require('../utils/idGenerator');
const { logActivity } = require('../utils/logger');
const { getWarrantyStatus } = require('../utils/warrantyCalculator');
const { createNotification } = require('../utils/notificationHelper');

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

function enrichServiceRequest(sr) {
  const warrantyStatus = sr.installation
    ? getWarrantyStatus(sr.installation.warrantyExpiryDate)
    : null;
  const isOverdue =
    (sr.status === 'PENDING' || sr.status === 'IN_PROGRESS') &&
    new Date(sr.dueDate) < new Date();
  return {
    ...sr,
    warrantyStatus,
    isOverdue
  };
}

async function getServiceRequests(req, res, next) {
  try {
    const {
      search = '',
      status = '',
      priority = '',
      technicianId = '',
      customerId = '',
      warranty = '',
      page = 1,
      limit = 20,
      sortField = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 20;
    const skip = (pageNum - 1) * limitNum;

    const where = {
      isArchived: false
    };

    // If technician role, only allow viewing their assigned service requests
    if (req.user.role === 'TECHNICIAN') {
      where.technicianId = await resolveTechnicianEmployeeId(req.user);
    } else if (technicianId) {
      where.technicianId = technicianId;
    }

    if (customerId) {
      where.customerId = customerId;
    }

    if (status && ['PENDING', 'IN_PROGRESS', 'COMPLETED'].includes(status.toUpperCase())) {
      where.status = status.toUpperCase();
    }

    if (priority && ['LOW', 'MEDIUM', 'HIGH', 'URGENT'].includes(priority.toUpperCase())) {
      where.priority = priority.toUpperCase();
    }

    if (search.trim()) {
      const q = search.trim();
      where.OR = [
        { serviceRequestId: { contains: q } },
        { issue: { contains: q } },
        { customer: { name: { contains: q } } },
        { customer: { phone: { contains: q } } },
        { installation: { is: { product: { contains: q } } } },
        { installation: { is: { model: { contains: q } } } },
        { installation: { is: { serialNumber: { contains: q } } } }
      ];
    }

    const [total, serviceRequests] = await Promise.all([
      prisma.serviceRequest.count({ where }),
      prisma.serviceRequest.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { [sortField]: sortOrder.toLowerCase() === 'asc' ? 'asc' : 'desc' },
        include: {
          customer: true,
          installation: true,
          technician: true,
          followUps: {
            orderBy: { createdAt: 'desc' }
          }
        }
      })
    ]);

    const enriched = serviceRequests.map(enrichServiceRequest);

    let finalData = enriched;
    if (warranty) {
      finalData = enriched.filter(
        (sr) => sr.warrantyStatus && sr.warrantyStatus.toLowerCase() === warranty.toLowerCase()
      );
    }

    return res.status(200).json({
      success: true,
      data: finalData,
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

async function getServiceRequestById(req, res, next) {
  try {
    const { id } = req.params;

    const sr = await prisma.serviceRequest.findFirst({
      where: {
        OR: [
          { serviceRequestId: id },
          { id: isNaN(parseInt(id, 10)) ? -1 : parseInt(id, 10) }
        ]
      },
      include: {
        customer: true,
        installation: true,
        technician: true,
        followUps: {
          orderBy: { createdAt: 'desc' }
        }
      }
    });

    if (!sr) {
      return res.status(404).json({ success: false, message: 'Service request not found.' });
    }

    // Role check for technician: can only view if assigned
    if (req.user.role === 'TECHNICIAN') {
      const techEmpId = await resolveTechnicianEmployeeId(req.user);
      if (sr.technicianId !== techEmpId) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You can only view service requests assigned to you.'
        });
      }
    }

    return res.status(200).json({
      success: true,
      data: enrichServiceRequest(sr)
    });
  } catch (error) {
    next(error);
  }
}

async function createServiceRequest(req, res, next) {
  try {
    const {
      customerId,
      installationId,
      issue,
      priority = 'MEDIUM',
      technicianId,
      complaintDate,
      dueDate
    } = req.body;

    if (!customerId || !issue || !issue.trim() || !complaintDate || !dueDate) {
      return res.status(400).json({
        success: false,
        message: 'Customer, Issue description, Complaint Date, and Due Date are required.'
      });
    }

    const cleanInstallationId =
      installationId && installationId !== 'SERVICE_ONLY' && String(installationId).trim()
        ? String(installationId).trim()
        : null;

    // Verify Customer (and Installation if provided)
    const [customer, installation] = await Promise.all([
      prisma.customer.findUnique({ where: { customerId } }),
      cleanInstallationId
        ? prisma.installation.findUnique({ where: { installationId: cleanInstallationId } })
        : Promise.resolve(null)
    ]);

    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer not found.' });
    }

    if (cleanInstallationId && (!installation || installation.customerId !== customerId)) {
      return res.status(400).json({
        success: false,
        message: 'Selected installation does not belong to this customer.'
      });
    }

    let tech = null;
    if (technicianId) {
      tech = await prisma.employee.findUnique({
        where: { employeeId: technicianId }
      });
      if (!tech) {
        return res.status(404).json({ success: false, message: 'Assigned technician not found.' });
      }
    }

    const validPriorities = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];
    const prio = validPriorities.includes(priority.toUpperCase()) ? priority.toUpperCase() : 'MEDIUM';

    const cDate = new Date(complaintDate);
    const dDate = new Date(dueDate);
    if (isNaN(cDate.getTime()) || isNaN(dDate.getTime())) {
      return res.status(400).json({ success: false, message: 'Invalid complaint or due date.' });
    }

    const serviceRequestId = await getNextId('serviceRequest', 'SR', 'serviceRequestId');
    const followUpId = await getNextId('followUp', 'FLW', 'followUpId');

    // Run in transaction: Create Service Request and automatically create linked initial FollowUp
    const result = await prisma.$transaction(async (tx) => {
      const sr = await tx.serviceRequest.create({
        data: {
          serviceRequestId,
          customerId,
          installationId: cleanInstallationId,
          issue: issue.trim(),
          priority: prio,
          technicianId: technicianId || null,
          complaintDate: cDate,
          dueDate: dDate,
          status: 'PENDING'
        }
      });

      await tx.followUp.create({
        data: {
          followUpId,
          serviceRequestId: sr.serviceRequestId,
          status: 'PENDING',
          notes: cleanInstallationId
            ? 'Initial follow-up generated upon service request creation.'
            : 'Initial follow-up generated for Service Only request.'
        }
      });

      return tx.serviceRequest.findUnique({
        where: { serviceRequestId: sr.serviceRequestId },
        include: {
          customer: true,
          installation: true,
          technician: true,
          followUps: true
        }
      });
    });

    const unitLabel = installation ? installation.product : 'Service Only';

    await logActivity({
      userId: req.user.userId,
      action: 'CREATE_SERVICE_REQUEST',
      description: `Created service request ${result.serviceRequestId} for ${customer.name} [${unitLabel}] (Issue: ${issue.slice(0, 40)}...).`,
      entityType: 'SERVICE_REQUEST',
      entityId: result.serviceRequestId,
      ipAddress: req.ip
    });

    // Notify technician if assigned
    if (tech) {
      const techUser = await prisma.user.findFirst({
        where: { employeeId: tech.employeeId, isActive: true }
      });

      await createNotification({
        userId: techUser ? techUser.userId : null,
        role: 'TECHNICIAN',
        title: 'New Service Request Assigned',
        message: `You have been assigned to service request ${result.serviceRequestId} for ${customer.name} (${unitLabel}). Due: ${dDate.toLocaleDateString()}.`,
        type: 'TECHNICIAN_ASSIGNMENT',
        entityType: 'SERVICE_REQUEST',
        entityId: result.serviceRequestId
      });
    }

    // Notify Admin / Owner
    await createNotification({
      role: 'ADMIN',
      title: 'New Service Request',
      message: `New service request ${result.serviceRequestId} created for ${customer.name} (${unitLabel}). Priority: ${prio}.`,
      type: 'SERVICE_REQUEST',
      entityType: 'SERVICE_REQUEST',
      entityId: result.serviceRequestId
    });

    return res.status(201).json({
      success: true,
      message: 'Service request created successfully.',
      data: enrichServiceRequest(result)
    });
  } catch (error) {
    next(error);
  }
}

async function updateServiceRequest(req, res, next) {
  try {
    const { id } = req.params;
    const { issue, priority, technicianId, complaintDate, dueDate, status, installationId } = req.body;

    const existing = await prisma.serviceRequest.findFirst({
      where: {
        OR: [
          { serviceRequestId: id },
          { id: isNaN(parseInt(id, 10)) ? -1 : parseInt(id, 10) }
        ]
      },
      include: {
        customer: true,
        installation: true,
        technician: true
      }
    });

    if (!existing) {
      return res.status(404).json({ success: false, message: 'Service request not found.' });
    }

    const updateData = {};
    if (issue) updateData.issue = issue.trim();
    if (complaintDate) updateData.complaintDate = new Date(complaintDate);
    if (dueDate) updateData.dueDate = new Date(dueDate);

    if (installationId !== undefined) {
      const cleanInstId =
        installationId && installationId !== 'SERVICE_ONLY' && String(installationId).trim()
          ? String(installationId).trim()
          : null;
      if (cleanInstId) {
        const inst = await prisma.installation.findUnique({ where: { installationId: cleanInstId } });
        if (!inst || inst.customerId !== existing.customerId) {
          return res.status(400).json({ success: false, message: 'Selected installation does not belong to this customer.' });
        }
      }
      updateData.installationId = cleanInstId;
    }

    if (priority) {
      const valid = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];
      if (valid.includes(priority.toUpperCase())) updateData.priority = priority.toUpperCase();
    }

    if (status) {
      const validStatus = ['PENDING', 'IN_PROGRESS', 'COMPLETED'];
      const upperStatus = status.toUpperCase();
      if (validStatus.includes(upperStatus)) {
        updateData.status = upperStatus;
        if (upperStatus === 'COMPLETED' && existing.status !== 'COMPLETED') {
          updateData.completedAt = new Date();
          updateData.completedById = req.user.employeeId || req.user.userId;
          updateData.completedByName = req.user.fullName;
        } else if (upperStatus !== 'COMPLETED') {
          updateData.completedAt = null;
          updateData.completedById = null;
          updateData.completedByName = null;
        }
      }
    }

    let reassigned = false;
    if (technicianId !== undefined) {
      if (technicianId && technicianId !== existing.technicianId) {
        const tech = await prisma.employee.findUnique({
          where: { employeeId: technicianId }
        });
        if (!tech) {
          return res.status(404).json({ success: false, message: 'Technician not found.' });
        }
        updateData.technicianId = technicianId;
        reassigned = true;
      } else if (!technicianId) {
        updateData.technicianId = null;
      }
    }

    const updated = await prisma.serviceRequest.update({
      where: { serviceRequestId: existing.serviceRequestId },
      data: updateData,
      include: {
        customer: true,
        installation: true,
        technician: true,
        followUps: true
      }
    });

    await logActivity({
      userId: req.user.userId,
      action: 'UPDATE_SERVICE_REQUEST',
      description: `Updated service request ${updated.serviceRequestId} (Status: ${updated.status}).`,
      entityType: 'SERVICE_REQUEST',
      entityId: updated.serviceRequestId,
      ipAddress: req.ip
    });

    if (reassigned && updated.technicianId) {
      const techUser = await prisma.user.findFirst({
        where: { employeeId: updated.technicianId, isActive: true }
      });

      await createNotification({
        userId: techUser ? techUser.userId : null,
        role: 'TECHNICIAN',
        title: 'Service Request Reassigned',
        message: `You have been assigned to service request ${updated.serviceRequestId} for ${updated.customer.name}.`,
        type: 'TECHNICIAN_ASSIGNMENT',
        entityType: 'SERVICE_REQUEST',
        entityId: updated.serviceRequestId
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Service request updated successfully.',
      data: enrichServiceRequest(updated)
    });
  } catch (error) {
    next(error);
  }
}

async function completeServiceRequest(req, res, next) {
  try {
    const { id } = req.params;
    const { review = '' } = req.body;

    const existing = await prisma.serviceRequest.findFirst({
      where: {
        isArchived: false,
        OR: [
          { serviceRequestId: id },
          { id: isNaN(parseInt(id, 10)) ? -1 : parseInt(id, 10) }
        ]
      },
      include: {
        customer: true,
        installation: true,
        technician: true,
        followUps: true
      }
    });

    if (!existing) {
      return res.status(404).json({ success: false, message: 'Service request not found.' });
    }

    // Authorization: Technician can only complete service requests assigned to themselves
    if (req.user.role === 'TECHNICIAN') {
      const techEmpId = await resolveTechnicianEmployeeId(req.user);
      if (!techEmpId || existing.technicianId !== techEmpId) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You can only complete service requests assigned to you.'
        });
      }
    }

    // Prevent duplicate completion submissions
    if (existing.status === 'COMPLETED') {
      return res.status(400).json({
        success: false,
        message: 'This service request has already been marked as completed.'
      });
    }

    const now = new Date();
    const cleanReview = review && String(review).trim() ? String(review).trim() : null;
    const completedById = req.user.employeeId || req.user.userId;
    const completedByName = req.user.fullName;
    const updatedByLabel = `${req.user.fullName} (${req.user.role})`;

    const updatedSr = await prisma.$transaction(async (tx) => {
      const sr = await tx.serviceRequest.update({
        where: { serviceRequestId: existing.serviceRequestId },
        data: {
          status: 'COMPLETED',
          completionReview: cleanReview,
          completedAt: now,
          completedById,
          completedByName
        }
      });

      // Synchronize related follow-ups to COMPLETED and preserve review in follow-up notes
      for (const flw of existing.followUps || []) {
        let nextNotes = flw.notes;
        if (cleanReview) {
          const noteLine = `[Completion Review - ${now.toLocaleDateString()}]: ${cleanReview}`;
          nextNotes = nextNotes ? `${nextNotes}\n${noteLine}` : noteLine;
        }
        await tx.followUp.update({
          where: { followUpId: flw.followUpId },
          data: {
            status: 'COMPLETED',
            lastUpdatedBy: updatedByLabel,
            lastUpdatedAt: now,
            notes: nextNotes
          }
        });
      }

      return tx.serviceRequest.findUnique({
        where: { serviceRequestId: sr.serviceRequestId },
        include: {
          customer: true,
          installation: true,
          technician: true,
          followUps: {
            orderBy: { createdAt: 'desc' }
          }
        }
      });
    });

    await logActivity({
      userId: req.user.userId,
      action: 'COMPLETE_SERVICE_REQUEST',
      description: `Service request ${updatedSr.serviceRequestId} (${updatedSr.customer.name}) marked COMPLETED by ${completedByName}${cleanReview ? ` with review: "${cleanReview.slice(0, 60)}"` : ''}.`,
      entityType: 'SERVICE_REQUEST',
      entityId: updatedSr.serviceRequestId,
      ipAddress: req.ip
    });

    await createNotification({
      role: 'ADMIN',
      title: 'Service Request Completed',
      message: `${completedByName} completed ${updatedSr.serviceRequestId} for ${updatedSr.customer.name}${cleanReview ? ` — "${cleanReview.slice(0, 80)}"` : '.'}`,
      type: 'SERVICE_REQUEST',
      entityType: 'SERVICE_REQUEST',
      entityId: updatedSr.serviceRequestId
    });

    return res.status(200).json({
      success: true,
      message: `Service request ${updatedSr.serviceRequestId} marked as Completed.`,
      data: enrichServiceRequest(updatedSr)
    });
  } catch (error) {
    next(error);
  }
}

async function reopenServiceRequest(req, res, next) {
  try {
    const { id } = req.params;

    const existing = await prisma.serviceRequest.findFirst({
      where: {
        OR: [
          { serviceRequestId: id },
          { id: isNaN(parseInt(id, 10)) ? -1 : parseInt(id, 10) }
        ]
      },
      include: {
        customer: true,
        installation: true,
        technician: true
      }
    });

    if (!existing) {
      return res.status(404).json({ success: false, message: 'Service request not found.' });
    }

    const followUpId = await getNextId('followUp', 'FLW', 'followUpId');

    const result = await prisma.$transaction(async (tx) => {
      const sr = await tx.serviceRequest.update({
        where: { serviceRequestId: existing.serviceRequestId },
        data: {
          status: 'PENDING',
          completedAt: null,
          completedById: null,
          completedByName: null
        }
      });

      await tx.followUp.create({
        data: {
          followUpId,
          serviceRequestId: sr.serviceRequestId,
          status: 'PENDING',
          notes: `Reopened by ${req.user.fullName} (${req.user.role}).`
        }
      });

      return tx.serviceRequest.findUnique({
        where: { serviceRequestId: sr.serviceRequestId },
        include: {
          customer: true,
          installation: true,
          technician: true,
          followUps: true
        }
      });
    });

    await logActivity({
      userId: req.user.userId,
      action: 'REOPEN_SERVICE_REQUEST',
      description: `Reopened service request ${result.serviceRequestId}.`,
      entityType: 'SERVICE_REQUEST',
      entityId: result.serviceRequestId,
      ipAddress: req.ip
    });

    // Notify technician and admins
    if (result.technicianId) {
      const techUser = await prisma.user.findFirst({
        where: { employeeId: result.technicianId, isActive: true }
      });
      await createNotification({
        userId: techUser ? techUser.userId : null,
        role: 'TECHNICIAN',
        title: 'Service Request Reopened',
        message: `Service request ${result.serviceRequestId} has been reopened.`,
        type: 'SERVICE_REQUEST',
        entityType: 'SERVICE_REQUEST',
        entityId: result.serviceRequestId
      });
    }

    await createNotification({
      role: 'ADMIN',
      title: 'Service Request Reopened',
      message: `Service request ${result.serviceRequestId} reopened by ${req.user.fullName}.`,
      type: 'SERVICE_REQUEST',
      entityType: 'SERVICE_REQUEST',
      entityId: result.serviceRequestId
    });

    return res.status(200).json({
      success: true,
      message: 'Service request reopened successfully.',
      data: enrichServiceRequest(result)
    });
  } catch (error) {
    next(error);
  }
}

async function deleteServiceRequest(req, res, next) {
  try {
    const { id } = req.params;

    const sr = await prisma.serviceRequest.findFirst({
      where: {
        OR: [
          { serviceRequestId: id },
          { id: isNaN(parseInt(id, 10)) ? -1 : parseInt(id, 10) }
        ]
      }
    });

    if (!sr) {
      return res.status(404).json({ success: false, message: 'Service request not found.' });
    }

    await prisma.serviceRequest.update({
      where: { serviceRequestId: sr.serviceRequestId },
      data: { isArchived: true }
    });

    await logActivity({
      userId: req.user.userId,
      action: 'ARCHIVE_SERVICE_REQUEST',
      description: `Archived service request ${sr.serviceRequestId}.`,
      entityType: 'SERVICE_REQUEST',
      entityId: sr.serviceRequestId,
      ipAddress: req.ip
    });

    return res.status(200).json({
      success: true,
      message: 'Service request safely archived.'
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getServiceRequests,
  getServiceRequestById,
  createServiceRequest,
  updateServiceRequest,
  completeServiceRequest,
  reopenServiceRequest,
  deleteServiceRequest
};
