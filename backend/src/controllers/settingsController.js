const prisma = require('../utils/prisma');
const { logActivity } = require('../utils/logger');

async function getSettings(req, res, next) {
  try {
    let settings = await prisma.settings.findFirst();
    if (!settings) {
      settings = await prisma.settings.create({
        data: {
          id: 1,
          companyName: 'PANSE EXPORTS',
          email: 'contact@panseexports.com',
          phone: '9876543210',
          address: 'Phase II, Industrial Area',
          city: 'Pune',
          state: 'Maharashtra',
          pincode: '411001',
          currency: 'INR',
          dateFormat: 'DD/MM/YYYY'
        }
      });
    }

    return res.status(200).json({
      success: true,
      data: settings
    });
  } catch (error) {
    next(error);
  }
}

async function updateSettings(req, res, next) {
  try {
    const { companyName, email, phone, address, city, state, pincode, currency, dateFormat } = req.body;

    let settings = await prisma.settings.findFirst();

    const data = {
      companyName: companyName ? companyName.trim() : 'PANSE EXPORTS',
      email: email ? email.trim() : undefined,
      phone: phone ? phone.trim() : undefined,
      address: address ? address.trim() : undefined,
      city: city ? city.trim() : undefined,
      state: state ? state.trim() : undefined,
      pincode: pincode ? pincode.trim() : undefined,
      currency: currency || 'INR',
      dateFormat: dateFormat || 'DD/MM/YYYY'
    };

    if (settings) {
      settings = await prisma.settings.update({
        where: { id: settings.id },
        data
      });
    } else {
      settings = await prisma.settings.create({
        data: {
          id: 1,
          ...data
        }
      });
    }

    await logActivity({
      userId: req.user.userId,
      action: 'UPDATE_SETTINGS',
      description: `Updated business settings.`,
      entityType: 'SETTINGS',
      entityId: '1',
      ipAddress: req.ip
    });

    return res.status(200).json({
      success: true,
      message: 'Settings updated successfully.',
      data: settings
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getSettings,
  updateSettings
};

