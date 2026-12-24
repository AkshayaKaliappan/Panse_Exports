const prisma = require('../utils/prisma');
const { getNextId } = require('../utils/idGenerator');
const { logActivity } = require('../utils/logger');

async function getEmployees(req, res, next) {
  try {
    const { search = '', role = '', page = 1, limit = 20 } = req.query;
    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 20;
    const skip = (pageNum - 1) * limitNum;

    const where = {
      isArchived: false
    };

    if (search.trim()) {
      const q = search.trim();
      where.OR = [
        { employeeId: { contains: q } },
        { name: { contains: q } },
        { phone: { contains: q } }
      ];
    }

    if (role && ['OWNER', 'ADMIN', 'TECHNICIAN'].includes(role.toUpperCase())) {
      where.role = role.toUpperCase();
    }

    const [total, employees] = await Promise.all([
      prisma.employee.count({ where }),
      prisma.employee.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { createdAt: 'desc' },
        include: {
          user: {
            select: {
              userId: true,
              username: true,
              email: true,
              isActive: true
            }
          },
          _count: {
            select: {
              serviceRequests: true
            }
          }
        }
      })
    ]);

    return res.status(200).json({
      success: true,
      data: employees,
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

async function getEmployeeById(req, res, next) {
  try {
    const { id } = req.params;

    const employee = await prisma.employee.findFirst({
      where: {
        OR: [
          { employeeId: id },
          { id: isNaN(parseInt(id, 10)) ? -1 : parseInt(id, 10) }
        ]
      },
      include: {
        user: {
          select: {
            userId: true,
            username: true,
            email: true,
            isActive: true
          }
        },
        serviceRequests: {
          where: { isArchived: false },
          include: {
            customer: true,
            installation: true,
            followUps: true
          },
          orderBy: { createdAt: 'desc' }
        }
      }
    });

    if (!employee) {
      return res.status(404).json({ success: false, message: 'Employee not found.' });
    }

    // If technician, compute task statistics & overdue items
    let technicianProfile = null;
    if (employee.role === 'TECHNICIAN') {
      const now = new Date();
      const assigned = employee.serviceRequests;
      const pending = assigned.filter(sr => sr.status === 'PENDING' || sr.status === 'IN_PROGRESS');
      const completed = assigned.filter(sr => sr.status === 'COMPLETED');
      const overdue = pending.filter(sr => new Date(sr.dueDate) < now);

      technicianProfile = {
        totalAssigned: assigned.length,
        pendingCount: pending.length,
        completedCount: completed.length,
        overdueCount: overdue.length,
        tasks: assigned.map(sr => ({
          serviceRequestId: sr.serviceRequestId,
          customerName: sr.customer.name,
          customerPhone: sr.customer.phone,
          customerCity: sr.customer.city,
          customerAddress: sr.customer.address,
          product: sr.installation?.product || 'Service Only',
          model: sr.installation?.model || '-',
          serialNumber: sr.installation?.serialNumber || 'N/A',
          issue: sr.issue,
          priority: sr.priority,
          status: sr.status,
          complaintDate: sr.complaintDate,
          dueDate: sr.dueDate,
          completionReview: sr.completionReview,
          completedAt: sr.completedAt,
          completedById: sr.completedById,
          completedByName: sr.completedByName || employee.name,
          updatedAt: sr.updatedAt,
          isOverdue: (sr.status === 'PENDING' || sr.status === 'IN_PROGRESS') && new Date(sr.dueDate) < now,
          followUps: sr.followUps
        }))
      };
    }

    return res.status(200).json({
      success: true,
      data: {
        ...employee,
        technicianProfile
      }
    });
  } catch (error) {
    next(error);
  }
}

async function createEmployee(req, res, next) {
  try {
    const { name, phone, role } = req.body;

    if (!name || !phone || !role) {
      return res.status(400).json({ success: false, message: 'Name, phone, and role are required.' });
    }

    const cleanPhone = String(phone).replace(/\D/g, '');
    if (cleanPhone.length !== 10) {
      return res.status(400).json({ success: false, message: 'Phone number must be exactly 10 digits.' });
    }

    const validRoles = ['OWNER', 'ADMIN', 'TECHNICIAN'];
    const empRole = role.toUpperCase();
    if (!validRoles.includes(empRole)) {
      return res.status(400).json({ success: false, message: 'Role must be OWNER, ADMIN, or TECHNICIAN.' });
    }

    const employeeId = await getNextId('employee', 'EMP', 'employeeId');

    const employee = await prisma.employee.create({
      data: {
        employeeId,
        name: name.trim(),
        phone: cleanPhone,
        role: empRole
      }
    });

    await logActivity({
      userId: req.user.userId,
      action: 'CREATE_EMPLOYEE',
      description: `Created employee ${employee.name} (${employee.employeeId}, ${employee.role}).`,
      entityType: 'EMPLOYEE',
      entityId: employee.employeeId,
      ipAddress: req.ip
    });

    return res.status(201).json({
      success: true,
      message: 'Employee registered successfully.',
      data: employee
    });
  } catch (error) {
    next(error);
  }
}

async function updateEmployee(req, res, next) {
  try {
    const { id } = req.params;
    const { name, phone, role } = req.body;

    const existing = await prisma.employee.findFirst({
      where: {
        OR: [
          { employeeId: id },
          { id: isNaN(parseInt(id, 10)) ? -1 : parseInt(id, 10) }
        ]
      }
    });

    if (!existing) {
      return res.status(404).json({ success: false, message: 'Employee not found.' });
    }

    const updateData = {};
    if (name) updateData.name = name.trim();
    if (phone) {
      const cleanPhone = String(phone).replace(/\D/g, '');
      if (cleanPhone.length !== 10) {
        return res.status(400).json({ success: false, message: 'Phone number must be exactly 10 digits.' });
      }
      updateData.phone = cleanPhone;
    }

    if (role) {
      const validRoles = ['OWNER', 'ADMIN', 'TECHNICIAN'];
      const empRole = role.toUpperCase();
      if (!validRoles.includes(empRole)) {
        return res.status(400).json({ success: false, message: 'Role must be OWNER, ADMIN, or TECHNICIAN.' });
      }
      updateData.role = empRole;
    }

    const updated = await prisma.employee.update({
      where: { employeeId: existing.employeeId },
      data: updateData
    });

    await logActivity({
      userId: req.user.userId,
      action: 'UPDATE_EMPLOYEE',
      description: `Updated employee ${updated.name} (${updated.employeeId}).`,
      entityType: 'EMPLOYEE',
      entityId: updated.employeeId,
      ipAddress: req.ip
    });

    return res.status(200).json({
      success: true,
      message: 'Employee details updated successfully.',
      data: updated
    });
  } catch (error) {
    next(error);
  }
}

async function deleteEmployee(req, res, next) {
  try {
    const { id } = req.params;

    const employee = await prisma.employee.findFirst({
      where: {
        OR: [
          { employeeId: id },
          { id: isNaN(parseInt(id, 10)) ? -1 : parseInt(id, 10) }
        ]
      },
      include: {
        _count: {
          select: {
            serviceRequests: true
          }
        },
        user: true
      }
    });

    if (!employee) {
      return res.status(404).json({ success: false, message: 'Employee not found.' });
    }

    // Historical records protection
    if (employee._count.serviceRequests > 0 || employee.user) {
      await prisma.employee.update({
        where: { employeeId: employee.employeeId },
        data: { isArchived: true }
      });

      // Also deactivate linked user if active (release username/email and invalidate sessions)
      if (employee.user) {
        await prisma.user.update({
          where: { userId: employee.user.userId },
          data: {
            isActive: false,
            activeUsername: null,
            activeEmail: null,
            deletedAt: employee.user.deletedAt || new Date(),
            employeeId: null,
            tokenVersion: { increment: 1 }
          }
        });
      }

      await logActivity({
        userId: req.user.userId,
        action: 'ARCHIVE_EMPLOYEE',
        description: `Archived employee ${employee.name} (${employee.employeeId}) with assigned historical records.`,
        entityType: 'EMPLOYEE',
        entityId: employee.employeeId,
        ipAddress: req.ip
      });

      return res.status(200).json({
        success: true,
        message: 'Employee has assigned historical tasks and has been safely archived.'
      });
    }

    await prisma.employee.delete({
      where: { employeeId: employee.employeeId }
    });

    await logActivity({
      userId: req.user.userId,
      action: 'DELETE_EMPLOYEE',
      description: `Deleted employee ${employee.name} (${employee.employeeId}).`,
      entityType: 'EMPLOYEE',
      entityId: employee.employeeId,
      ipAddress: req.ip
    });

    return res.status(200).json({
      success: true,
      message: 'Employee deleted successfully.'
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getEmployees,
  getEmployeeById,
  createEmployee,
  updateEmployee,
  deleteEmployee
};

