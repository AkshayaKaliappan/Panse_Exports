const prisma = require('../utils/prisma');
const { getNextId } = require('../utils/idGenerator');
const { logActivity } = require('../utils/logger');
const { enrichInstallation } = require('../utils/warrantyCalculator');

async function getCustomers(req, res, next) {
  try {
    const { search = '', city = '', page = 1, limit = 20, sortField = 'createdAt', sortOrder = 'desc' } = req.query;
    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 20;
    const skip = (pageNum - 1) * limitNum;

    const where = {
      isArchived: false
    };

    if (search.trim()) {
      const q = search.trim();
      where.OR = [
        { customerId: { contains: q } },
        { name: { contains: q } },
        { phone: { contains: q } },
        { city: { contains: q } },
        { address: { contains: q } },
        { pincode: { contains: q } }
      ];
    }

    if (city.trim()) {
      where.city = { contains: city.trim() };
    }

    const [total, customers] = await Promise.all([
      prisma.customer.count({ where }),
      prisma.customer.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { [sortField]: sortOrder.toLowerCase() === 'asc' ? 'asc' : 'desc' },
        include: {
          _count: {
            select: {
              installations: { where: { isArchived: false } },
              serviceRequests: { where: { isArchived: false } }
            }
          }
        }
      })
    ]);

    return res.status(200).json({
      success: true,
      data: customers,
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

async function getCustomerById(req, res, next) {
  try {
    const { id } = req.params;

    const customer = await prisma.customer.findFirst({
      where: {
        OR: [
          { customerId: id },
          { id: isNaN(parseInt(id, 10)) ? -1 : parseInt(id, 10) }
        ]
      },
      include: {
        installations: {
          where: { isArchived: false },
          include: {
            billing: {
              include: {
                payments: { orderBy: { paymentDate: 'desc' } }
              }
            }
          },
          orderBy: { installedDate: 'desc' }
        },
        serviceRequests: {
          where: { isArchived: false },
          include: {
            technician: true,
            installation: true,
            followUps: { orderBy: { createdAt: 'desc' } }
          },
          orderBy: { createdAt: 'desc' }
        }
      }
    });

    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer not found.' });
    }

    // Enrich installations with automatic warranty status
    const enrichedInstallations = customer.installations.map(enrichInstallation);

    // Collect all billings and payments from installations
    const billingHistory = [];
    const paymentHistory = [];
    customer.installations.forEach(inst => {
      if (inst.billing && !inst.billing.isArchived) {
        billingHistory.push({
          ...inst.billing,
          product: inst.product,
          serialNumber: inst.serialNumber
        });
        if (inst.billing.payments) {
          inst.billing.payments.forEach(pay => {
            paymentHistory.push({
              ...pay,
              billingId: inst.billing.billingId,
              product: inst.product
            });
          });
        }
      }
    });

    // Customer 360° Profile format
    const profile = {
      ...customer,
      installations: enrichedInstallations,
      billingHistory,
      paymentHistory
    };

    return res.status(200).json({
      success: true,
      data: profile
    });
  } catch (error) {
    next(error);
  }
}

async function createCustomer(req, res, next) {
  try {
    const { name, phone, city, address, pincode } = req.body;

    if (!name || !phone || !city || !address || !pincode) {
      return res.status(400).json({ success: false, message: 'All customer fields are required.' });
    }

    const cleanPhone = String(phone).replace(/\D/g, '');
    if (cleanPhone.length !== 10) {
      return res.status(400).json({ success: false, message: 'Phone number must be exactly 10 digits.' });
    }

    const cleanPincode = String(pincode).replace(/\D/g, '');
    if (cleanPincode.length !== 6) {
      return res.status(400).json({ success: false, message: 'Pincode must be exactly 6 digits.' });
    }

    // Check duplicate phone among active customers
    const existing = await prisma.customer.findFirst({
      where: {
        phone: cleanPhone,
        isArchived: false
      }
    });

    if (existing) {
      return res.status(400).json({
        success: false,
        message: `A customer with phone number ${cleanPhone} already exists (${existing.name} - ${existing.customerId}).`
      });
    }

    const customerId = await getNextId('customer', 'CUST', 'customerId');

    const customer = await prisma.customer.create({
      data: {
        customerId,
        name: name.trim(),
        phone: cleanPhone,
        city: city.trim(),
        address: address.trim(),
        pincode: cleanPincode
      }
    });

    await logActivity({
      userId: req.user.userId,
      action: 'CREATE_CUSTOMER',
      description: `Created customer ${customer.name} (${customer.customerId})`,
      entityType: 'CUSTOMER',
      entityId: customer.customerId,
      ipAddress: req.ip
    });

    return res.status(201).json({
      success: true,
      message: 'Customer registered successfully.',
      data: customer
    });
  } catch (error) {
    next(error);
  }
}

async function updateCustomer(req, res, next) {
  try {
    const { id } = req.params;
    const { name, phone, city, address, pincode } = req.body;

    const existing = await prisma.customer.findFirst({
      where: {
        OR: [
          { customerId: id },
          { id: isNaN(parseInt(id, 10)) ? -1 : parseInt(id, 10) }
        ]
      }
    });

    if (!existing) {
      return res.status(404).json({ success: false, message: 'Customer not found.' });
    }

    const updateData = {};
    if (name) updateData.name = name.trim();
    if (city) updateData.city = city.trim();
    if (address) updateData.address = address.trim();

    if (phone) {
      const cleanPhone = String(phone).replace(/\D/g, '');
      if (cleanPhone.length !== 10) {
        return res.status(400).json({ success: false, message: 'Phone number must be exactly 10 digits.' });
      }

      // Check if duplicate for other active customers
      const duplicate = await prisma.customer.findFirst({
        where: {
          phone: cleanPhone,
          isArchived: false,
          NOT: { customerId: existing.customerId }
        }
      });

      if (duplicate) {
        return res.status(400).json({
          success: false,
          message: `Phone number is already associated with customer ${duplicate.name} (${duplicate.customerId}).`
        });
      }

      updateData.phone = cleanPhone;
    }

    if (pincode) {
      const cleanPincode = String(pincode).replace(/\D/g, '');
      if (cleanPincode.length !== 6) {
        return res.status(400).json({ success: false, message: 'Pincode must be exactly 6 digits.' });
      }
      updateData.pincode = cleanPincode;
    }

    const updated = await prisma.customer.update({
      where: { customerId: existing.customerId },
      data: updateData
    });

    await logActivity({
      userId: req.user.userId,
      action: 'UPDATE_CUSTOMER',
      description: `Updated customer ${updated.name} (${updated.customerId})`,
      entityType: 'CUSTOMER',
      entityId: updated.customerId,
      ipAddress: req.ip
    });

    return res.status(200).json({
      success: true,
      message: 'Customer details updated successfully.',
      data: updated
    });
  } catch (error) {
    next(error);
  }
}

async function deleteCustomer(req, res, next) {
  try {
    const { id } = req.params;

    const customer = await prisma.customer.findFirst({
      where: {
        OR: [
          { customerId: id },
          { id: isNaN(parseInt(id, 10)) ? -1 : parseInt(id, 10) }
        ]
      },
      include: {
        _count: {
          select: {
            installations: { where: { isArchived: false } },
            serviceRequests: { where: { isArchived: false } }
          }
        }
      }
    });

    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer not found.' });
    }

    // Historical record protection
    if (customer._count.installations > 0 || customer._count.serviceRequests > 0) {
      // Archive safely to protect installation and service history
      await prisma.customer.update({
        where: { customerId: customer.customerId },
        data: { isArchived: true }
      });

      await logActivity({
        userId: req.user.userId,
        action: 'ARCHIVE_CUSTOMER',
        description: `Archived customer ${customer.name} (${customer.customerId}) with linked installations/service requests.`,
        entityType: 'CUSTOMER',
        entityId: customer.customerId,
        ipAddress: req.ip
      });

      return res.status(200).json({
        success: true,
        message: 'Customer has active history and has been safely archived.'
      });
    }

    // If completely clean of history, delete
    await prisma.customer.delete({
      where: { customerId: customer.customerId }
    });

    await logActivity({
      userId: req.user.userId,
      action: 'DELETE_CUSTOMER',
      description: `Deleted customer ${customer.name} (${customer.customerId}).`,
      entityType: 'CUSTOMER',
      entityId: customer.customerId,
      ipAddress: req.ip
    });

    return res.status(200).json({
      success: true,
      message: 'Customer deleted successfully.'
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getCustomers,
  getCustomerById,
  createCustomer,
  updateCustomer,
  deleteCustomer
};

