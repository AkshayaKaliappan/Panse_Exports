const bcrypt = require('bcryptjs');
const prisma = require('../utils/prisma');
const { getNextId } = require('../utils/idGenerator');
const { logActivity } = require('../utils/logger');

async function getUsers(req, res, next) {
  try {
    const { search = '', role = '', includeInactive = 'false', page = 1, limit = 20 } = req.query;
    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 20;
    const skip = (pageNum - 1) * limitNum;

    const where = {};

    // By default, active user management list only displays active accounts
    if (includeInactive !== 'true') {
      where.isActive = true;
    }

    if (search.trim()) {
      const q = search.trim();
      where.OR = [
        { userId: { contains: q } },
        { username: { contains: q } },
        { email: { contains: q } },
        { fullName: { contains: q } },
        { phone: { contains: q } }
      ];
    }

    if (role && ['OWNER', 'ADMIN', 'TECHNICIAN'].includes(role.toUpperCase())) {
      where.role = role.toUpperCase();
    }

    const [total, users] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          userId: true,
          username: true,
          email: true,
          fullName: true,
          phone: true,
          role: true,
          isActive: true,
          employeeId: true,
          employee: true,
          createdAt: true,
          updatedAt: true
        }
      })
    ]);

    return res.status(200).json({
      success: true,
      data: users,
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

async function createUser(req, res, next) {
  try {
    const { username, email, password, fullName, phone, role, employeeId } = req.body;

    if (!username || !email || !password || !fullName || !role) {
      return res.status(400).json({ success: false, message: 'Username, email, password, full name, and role are required.' });
    }

    const validRoles = ['OWNER', 'ADMIN', 'TECHNICIAN'];
    const userRole = role.toUpperCase();
    if (!validRoles.includes(userRole)) {
      return res.status(400).json({ success: false, message: 'Invalid role. Must be OWNER, ADMIN, or TECHNICIAN.' });
    }

    const cleanUsername = username.trim();
    const cleanEmail = email.trim().toLowerCase();

    // Check existing username or email ONLY among active accounts (allows reuse of deactivated/deleted usernames & emails)
    const existing = await prisma.user.findFirst({
      where: {
        isActive: true,
        OR: [
          { username: cleanUsername },
          { email: cleanEmail },
          { activeUsername: cleanUsername },
          { activeEmail: cleanEmail }
        ]
      }
    });

    if (existing) {
      return res.status(400).json({
        success: false,
        message: existing.username.toLowerCase() === cleanUsername.toLowerCase()
          ? 'Username is already taken.'
          : 'Email is already registered.'
      });
    }

    // If employeeId provided, check if valid and not already linked to an active user
    if (employeeId) {
      const emp = await prisma.employee.findUnique({
        where: { employeeId }
      });
      if (!emp) {
        return res.status(404).json({ success: false, message: 'Specified employee record does not exist.' });
      }
      const linkedUser = await prisma.user.findFirst({
        where: { employeeId }
      });
      if (linkedUser) {
        if (linkedUser.isActive) {
          return res.status(400).json({ success: false, message: 'This employee already has a login account.' });
        }
        // Unlink inactive user's employeeId so the active user can bind to it
        await prisma.user.update({
          where: { userId: linkedUser.userId },
          data: { employeeId: null }
        });
      }
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);
    const userId = await getNextId('user', 'USR', 'userId');

    const cleanPhone = phone ? String(phone).replace(/\D/g, '') : '';

    const user = await prisma.user.create({
      data: {
        userId,
        username: cleanUsername,
        email: cleanEmail,
        activeUsername: cleanUsername,
        activeEmail: cleanEmail,
        passwordHash,
        fullName: fullName.trim(),
        phone: cleanPhone,
        role: userRole,
        employeeId: employeeId || null,
        isActive: true,
        tokenVersion: 0
      },
      select: {
        id: true,
        userId: true,
        username: true,
        email: true,
        fullName: true,
        phone: true,
        role: true,
        isActive: true,
        employeeId: true,
        createdAt: true
      }
    });

    await logActivity({
      userId: req.user.userId,
      action: 'CREATE_USER',
      description: `Created user account ${user.username} (${user.fullName}, ${user.role}).`,
      entityType: 'USER',
      entityId: user.userId,
      ipAddress: req.ip
    });

    return res.status(201).json({
      success: true,
      message: 'User account created successfully.',
      data: user
    });
  } catch (error) {
    next(error);
  }
}

async function updateUser(req, res, next) {
  try {
    const { id } = req.params;
    const { fullName, phone, role, isActive, password, employeeId, email } = req.body;

    const existing = await prisma.user.findFirst({
      where: {
        OR: [
          { userId: id },
          { id: isNaN(parseInt(id, 10)) ? -1 : parseInt(id, 10) }
        ]
      }
    });

    if (!existing) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const updateData = {};
    if (fullName) updateData.fullName = fullName.trim();
    if (phone !== undefined) updateData.phone = String(phone).replace(/\D/g, '');

    if (email && email.trim().toLowerCase() !== existing.email.toLowerCase()) {
      const cleanEmail = email.trim().toLowerCase();
      const emailTaken = await prisma.user.findFirst({
        where: {
          isActive: true,
          NOT: { userId: existing.userId },
          OR: [{ email: cleanEmail }, { activeEmail: cleanEmail }]
        }
      });
      if (emailTaken) {
        return res.status(400).json({ success: false, message: 'Email is already registered to another active user.' });
      }
      updateData.email = cleanEmail;
      if (existing.isActive && isActive !== false) {
        updateData.activeEmail = cleanEmail;
      }
    }

    if (role) {
      const validRoles = ['OWNER', 'ADMIN', 'TECHNICIAN'];
      const userRole = role.toUpperCase();
      if (!validRoles.includes(userRole)) {
        return res.status(400).json({ success: false, message: 'Invalid role.' });
      }
      // Safety check: Cannot demote the last active OWNER
      if (existing.role === 'OWNER' && userRole !== 'OWNER') {
        const ownerCount = await prisma.user.count({
          where: { role: 'OWNER', isActive: true }
        });
        if (ownerCount <= 1) {
          return res.status(400).json({ success: false, message: 'Cannot demote the only remaining active Owner.' });
        }
      }
      updateData.role = userRole;
    }

    if (isActive !== undefined) {
      const targetActive = Boolean(isActive);
      if (!targetActive) {
        if (existing.userId === req.user.userId) {
          return res.status(400).json({ success: false, message: 'You cannot deactivate your own active account.' });
        }
        // Safety check: Cannot deactivate the last active OWNER
        if (existing.role === 'OWNER') {
          const ownerCount = await prisma.user.count({
            where: { role: 'OWNER', isActive: true }
          });
          if (ownerCount <= 1) {
            return res.status(400).json({ success: false, message: 'Cannot deactivate the only active Owner.' });
          }
        }
        updateData.isActive = false;
        updateData.activeUsername = null;
        updateData.activeEmail = null;
        updateData.deletedAt = new Date();
        updateData.employeeId = null;
        updateData.tokenVersion = { increment: 1 };
      } else {
        // Reactivation check: ensure username/email are not currently taken by another active account
        const conflict = await prisma.user.findFirst({
          where: {
            isActive: true,
            NOT: { userId: existing.userId },
            OR: [
              { username: existing.username },
              { email: existing.email.toLowerCase() }
            ]
          }
        });
        if (conflict) {
          return res.status(400).json({
            success: false,
            message: 'Cannot reactivate account because its username or email is already in use by another active user.'
          });
        }
        updateData.isActive = true;
        updateData.activeUsername = existing.username;
        updateData.activeEmail = (updateData.email || existing.email).toLowerCase();
        updateData.deletedAt = null;
      }
    }

    if (employeeId !== undefined && updateData.isActive !== false) {
      if (employeeId) {
        const linked = await prisma.user.findFirst({
          where: {
            employeeId,
            NOT: { userId: existing.userId }
          }
        });
        if (linked) {
          if (linked.isActive) {
            return res.status(400).json({ success: false, message: 'This employee is already linked to another active account.' });
          }
          await prisma.user.update({
            where: { userId: linked.userId },
            data: { employeeId: null }
          });
        }
      }
      updateData.employeeId = employeeId || null;
    }

    if (password && password.trim().length >= 6) {
      const salt = await bcrypt.genSalt(10);
      updateData.passwordHash = await bcrypt.hash(password.trim(), salt);
    }

    const updated = await prisma.user.update({
      where: { userId: existing.userId },
      data: updateData,
      select: {
        id: true,
        userId: true,
        username: true,
        email: true,
        fullName: true,
        phone: true,
        role: true,
        isActive: true,
        employeeId: true,
        updatedAt: true
      }
    });

    await logActivity({
      userId: req.user.userId,
      action: 'UPDATE_USER',
      description: `Updated user account ${updated.username} (${updated.userId}).`,
      entityType: 'USER',
      entityId: updated.userId,
      ipAddress: req.ip
    });

    return res.status(200).json({
      success: true,
      message: 'User updated successfully.',
      data: updated
    });
  } catch (error) {
    next(error);
  }
}

async function deactivateAndDeleteUser(req, res, next) {
  try {
    const { id } = req.params;

    const existing = await prisma.user.findFirst({
      where: {
        OR: [
          { userId: id },
          { id: isNaN(parseInt(id, 10)) ? -1 : parseInt(id, 10) }
        ]
      }
    });

    if (!existing) {
      return res.status(404).json({ success: false, message: 'User account not found.' });
    }

    if (existing.userId === req.user.userId) {
      return res.status(400).json({
        success: false,
        message: 'You cannot deactivate and delete your own currently logged-in account.'
      });
    }

    if (existing.role === 'OWNER' && existing.isActive) {
      const ownerCount = await prisma.user.count({
        where: { role: 'OWNER', isActive: true }
      });
      if (ownerCount <= 1) {
        return res.status(400).json({
          success: false,
          message: 'Cannot deactivate and delete the only remaining active Owner.'
        });
      }
    }

    await prisma.user.update({
      where: { userId: existing.userId },
      data: {
        isActive: false,
        activeUsername: null,
        activeEmail: null,
        deletedAt: existing.deletedAt || new Date(),
        employeeId: null,
        tokenVersion: { increment: 1 }
      }
    });

    await logActivity({
      userId: req.user.userId,
      action: 'DEACTIVATE_DELETE_USER',
      description: `Deactivated and removed user account ${existing.username} (${existing.userId}) from active list. Username is now available for reuse.`,
      entityType: 'USER',
      entityId: existing.userId,
      ipAddress: req.ip
    });

    return res.status(200).json({
      success: true,
      message: `Account @${existing.username} deactivated and removed from active user list.`
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getUsers,
  createUser,
  updateUser,
  deactivateAndDeleteUser
};
