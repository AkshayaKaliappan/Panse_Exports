const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../utils/prisma');
const { logActivity } = require('../utils/logger');
const { JWT_SECRET } = require('../middleware/authMiddleware');

async function login(req, res, next) {
  try {
    const { username, password } = req.body;
    const role = req.body.role || req.body.selectedRole;

    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: 'Username/Email and password are required.'
      });
    }

    if (!role) {
      return res.status(400).json({
        success: false,
        message: 'Please select your role (Owner, Admin, or Technician).'
      });
    }

    const validRoles = ['OWNER', 'ADMIN', 'TECHNICIAN'];
    const normalizedRole = String(role).trim().toUpperCase();

    if (!validRoles.includes(normalizedRole)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid role selection. Must be OWNER, ADMIN, or TECHNICIAN.'
      });
    }

    // Look up active user first by username or email (supports username reuse after soft-delete)
    const trimmedIdentifier = username.trim();
    const lowerIdentifier = trimmedIdentifier.toLowerCase();

    let user = await prisma.user.findFirst({
      where: {
        isActive: true,
        OR: [
          { username: trimmedIdentifier },
          { email: lowerIdentifier }
        ]
      },
      include: {
        employee: true
      }
    });

    // If no active user found, check if a deactivated account matches so we return 403
    if (!user) {
      const inactiveUser = await prisma.user.findFirst({
        where: {
          isActive: false,
          OR: [
            { username: trimmedIdentifier },
            { email: lowerIdentifier }
          ]
        },
        orderBy: { id: 'desc' }
      });

      if (inactiveUser) {
        return res.status(403).json({
          success: false,
          message: 'Your account has been deactivated. Please contact an administrator.'
        });
      }

      return res.status(401).json({
        success: false,
        message: 'Invalid credentials. Please verify your username/email and password.'
      });
    }

    // Verify password with bcrypt
    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials. Please verify your username/email and password.'
      });
    }

    // Strict backend role verification: verify selected role matches database role
    if (user.role !== normalizedRole) {
      return res.status(403).json({
        success: false,
        message: `Role mismatch: This account is registered as ${user.role}, but ${normalizedRole} was selected.`
      });
    }

    const token = jwt.sign(
      {
        userId: user.userId,
        role: user.role,
        username: user.username,
        email: user.email,
        tokenVersion: user.tokenVersion || 0
      },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    await logActivity({
      userId: user.userId,
      action: 'USER_LOGIN',
      description: `User ${user.fullName} (${user.role}) logged in successfully.`,
      entityType: 'USER',
      entityId: user.userId,
      ipAddress: req.ip
    });

    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      token,
      user: {
        userId: user.userId,
        username: user.username,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        phone: user.phone,
        employeeId: user.employeeId
      }
    });
  } catch (error) {
    next(error);
  }
}

async function getMe(req, res, next) {
  try {
    const user = await prisma.user.findUnique({
      where: { userId: req.user.userId },
      include: {
        employee: true
      }
    });

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    return res.status(200).json({
      success: true,
      user: {
        userId: user.userId,
        username: user.username,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        phone: user.phone,
        employeeId: user.employeeId,
        isActive: user.isActive
      }
    });
  } catch (error) {
    next(error);
  }
}

async function logout(req, res, next) {
  try {
    if (req.user) {
      await logActivity({
        userId: req.user.userId,
        action: 'USER_LOGOUT',
        description: `User ${req.user.fullName} logged out.`,
        entityType: 'USER',
        entityId: req.user.userId,
        ipAddress: req.ip
      });
    }
    return res.status(200).json({ success: true, message: 'Logged out successfully.' });
  } catch (error) {
    next(error);
  }
}

async function changePassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ success: false, message: 'Current and new password are required.' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ success: false, message: 'New password must be at least 6 characters long.' });
    }

    const user = await prisma.user.findUnique({
      where: { userId: req.user.userId }
    });

    const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isMatch) {
      return res.status(400).json({ success: false, message: 'Current password is incorrect.' });
    }

    const salt = await bcrypt.genSalt(10);
    const newHash = await bcrypt.hash(newPassword, salt);

    await prisma.user.update({
      where: { userId: req.user.userId },
      data: { passwordHash: newHash }
    });

    await logActivity({
      userId: req.user.userId,
      action: 'PASSWORD_CHANGE',
      description: `User ${req.user.fullName} changed their password.`,
      entityType: 'USER',
      entityId: req.user.userId,
      ipAddress: req.ip
    });

    return res.status(200).json({ success: true, message: 'Password updated successfully.' });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  login,
  getMe,
  logout,
  changePassword
};
