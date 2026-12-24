const prisma = require('../utils/prisma');
const { getNextId } = require('../utils/idGenerator');
const { logActivity } = require('../utils/logger');
const {
  calculateWarrantyExpiry,
  getWarrantyStatus,
  isExpiringWithinDays,
  enrichInstallation
} = require('../utils/warrantyCalculator');
const { createNotification } = require('../utils/notificationHelper');
const {
  syncPurchaseOnInstallation,
  decrementPurchaseItem
} = require('../utils/purchaseHelper');

async function getInstallations(req, res, next) {
  try {
    const {
      search = '',
      warrantyStatus = '',
      customerId = '',
      expiringSoon = '',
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

    if (customerId) {
      where.customerId = customerId;
    }

    if (search.trim()) {
      const q = search.trim();
      where.OR = [
        { installationId: { contains: q } },
        { product: { contains: q } },
        { model: { contains: q } },
        { brand: { contains: q } },
        { serialNumber: { contains: q } },
        { purchasedFrom: { contains: q } },
        { customer: { name: { contains: q } } },
        { customer: { phone: { contains: q } } }
      ];
    }

    const now = new Date();
    const thirtyDaysAhead = new Date();
    thirtyDaysAhead.setDate(thirtyDaysAhead.getDate() + 30);

    if (warrantyStatus.toLowerCase() === 'active') {
      where.warrantyExpiryDate = { gt: now };
    } else if (warrantyStatus.toLowerCase() === 'inactive') {
      where.warrantyExpiryDate = { lte: now };
    }

    if (expiringSoon === 'true') {
      where.warrantyExpiryDate = {
        gt: now,
        lte: thirtyDaysAhead
      };
    }

    const [total, installations] = await Promise.all([
      prisma.installation.count({ where }),
      prisma.installation.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { [sortField]: sortOrder.toLowerCase() === 'asc' ? 'asc' : 'desc' },
        include: {
          customer: {
            select: {
              customerId: true,
              name: true,
              phone: true,
              city: true
            }
          },
          billing: {
            select: {
              billingId: true,
              totalAmount: true,
              receivedAmount: true,
              pendingAmount: true,
              status: true
            }
          },
          purchaseItem: {
            include: {
              shop: true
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

    const enriched = installations.map(enrichInstallation);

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

async function getInstallationById(req, res, next) {
  try {
    const { id } = req.params;

    const installation = await prisma.installation.findFirst({
      where: {
        OR: [
          { installationId: id },
          { id: isNaN(parseInt(id, 10)) ? -1 : parseInt(id, 10) }
        ]
      },
      include: {
        customer: true,
        purchaseItem: {
          include: {
            shop: true
          }
        },
        billing: {
          include: {
            payments: { orderBy: { paymentDate: 'desc' } }
          }
        },
        serviceRequests: {
          include: {
            technician: true,
            followUps: true
          },
          orderBy: { createdAt: 'desc' }
        }
      }
    });

    if (!installation) {
      return res.status(404).json({ success: false, message: 'Installation record not found.' });
    }

    const enriched = enrichInstallation(installation);

    return res.status(200).json({
      success: true,
      data: enriched
    });
  } catch (error) {
    next(error);
  }
}

async function createInstallation(req, res, next) {
  try {
    const {
      customerId,
      product,
      model,
      brand,
      serialNumber,
      installedDate,
      warrantyMonths,
      warrantyYears,
      purchasedFrom
    } = req.body;

    if (
      !customerId ||
      !product ||
      !model ||
      !brand ||
      !serialNumber ||
      !installedDate ||
      !purchasedFrom ||
      (warrantyMonths === undefined && warrantyYears === undefined)
    ) {
      return res.status(400).json({
        success: false,
        message: 'All installation fields including Purchased From and Warranty Months are required.'
      });
    }

    const cleanSerial = serialNumber.trim();
    const cleanShop = purchasedFrom.trim();

    if (!cleanShop) {
      return res.status(400).json({
        success: false,
        message: 'Purchased From (shop/vendor name) is required.'
      });
    }

    // Verify customer exists
    const customer = await prisma.customer.findUnique({
      where: { customerId }
    });

    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer not found.' });
    }

    // Check unique serial number
    const existingSerial = await prisma.installation.findFirst({
      where: { serialNumber: cleanSerial }
    });

    if (existingSerial) {
      return res.status(400).json({
        success: false,
        message: `An installation with serial number "${cleanSerial}" already exists (${existingSerial.installationId}).`
      });
    }

    const instDate = new Date(installedDate);
    if (isNaN(instDate.getTime())) {
      return res.status(400).json({ success: false, message: 'Invalid installed date format.' });
    }

    let months = parseInt(warrantyMonths, 10);
    if (isNaN(months) && warrantyYears !== undefined) {
      months = parseInt(warrantyYears, 10) * 12;
    }
    if (isNaN(months) || months < 0) {
      return res.status(400).json({ success: false, message: 'Warranty months must be a valid non-negative number.' });
    }

    const expiryDate = calculateWarrantyExpiry(instDate, months);
    const installationId = await getNextId('installation', 'INST', 'installationId');

    // Sync with Purchase Details
    const { item: purchaseItem } = await syncPurchaseOnInstallation({
      shopName: cleanShop,
      product,
      brand,
      model
    });

    const installation = await prisma.installation.create({
      data: {
        installationId,
        customerId,
        product: product.trim(),
        model: model.trim(),
        brand: brand.trim(),
        serialNumber: cleanSerial,
        installedDate: instDate,
        warrantyMonths: months,
        warrantyYears: Math.floor(months / 12),
        warrantyExpiryDate: expiryDate,
        purchasedFrom: cleanShop,
        purchaseItemId: purchaseItem ? purchaseItem.itemId : null
      },
      include: {
        customer: true,
        purchaseItem: {
          include: {
            shop: true
          }
        }
      }
    });

    await logActivity({
      userId: req.user.userId,
      action: 'CREATE_INSTALLATION',
      description: `Created installation ${installation.installationId} for customer ${customer.name} (${product} - ${cleanSerial}) purchased from ${cleanShop}.`,
      entityType: 'INSTALLATION',
      entityId: installation.installationId,
      ipAddress: req.ip
    });

    // Check if warranty is expiring soon (if warranty was 0 or immediate)
    if (isExpiringWithinDays(expiryDate, 30)) {
      await createNotification({
        role: 'ADMIN',
        title: 'Warranty Expiring Soon',
        message: `Warranty for ${installation.product} (SN: ${installation.serialNumber}) under ${customer.name} expires soon.`,
        type: 'WARRANTY_EXPIRY',
        entityType: 'INSTALLATION',
        entityId: installation.installationId
      });
    }

    const enriched = enrichInstallation(installation);

    return res.status(201).json({
      success: true,
      message: 'Installation saved successfully. Ready for billing redirection.',
      data: enriched
    });
  } catch (error) {
    next(error);
  }
}

async function updateInstallation(req, res, next) {
  try {
    const { id } = req.params;
    const {
      product,
      model,
      brand,
      serialNumber,
      installedDate,
      warrantyMonths,
      warrantyYears,
      purchasedFrom
    } = req.body;

    const existing = await prisma.installation.findFirst({
      where: {
        OR: [
          { installationId: id },
          { id: isNaN(parseInt(id, 10)) ? -1 : parseInt(id, 10) }
        ]
      }
    });

    if (!existing) {
      return res.status(404).json({ success: false, message: 'Installation record not found.' });
    }

    const updateData = {};
    const newProduct = product !== undefined ? product.trim() : existing.product;
    const newModel = model !== undefined ? model.trim() : existing.model;
    const newBrand = brand !== undefined ? brand.trim() : existing.brand;
    const newShop = purchasedFrom !== undefined ? purchasedFrom.trim() : existing.purchasedFrom;

    if (product !== undefined) updateData.product = newProduct;
    if (model !== undefined) updateData.model = newModel;
    if (brand !== undefined) updateData.brand = newBrand;
    if (purchasedFrom !== undefined) updateData.purchasedFrom = newShop;

    if (serialNumber) {
      const cleanSerial = serialNumber.trim();
      const duplicate = await prisma.installation.findFirst({
        where: {
          serialNumber: cleanSerial,
          NOT: { installationId: existing.installationId }
        }
      });
      if (duplicate) {
        return res.status(400).json({
          success: false,
          message: `Serial number "${cleanSerial}" is already assigned to installation ${duplicate.installationId}.`
        });
      }
      updateData.serialNumber = cleanSerial;
    }

    let instDate = existing.installedDate;
    if (installedDate) {
      instDate = new Date(installedDate);
      if (isNaN(instDate.getTime())) {
        return res.status(400).json({ success: false, message: 'Invalid installed date.' });
      }
      updateData.installedDate = instDate;
    }

    let months = existing.warrantyMonths;
    if (warrantyMonths !== undefined) {
      months = parseInt(warrantyMonths, 10);
      if (isNaN(months) || months < 0) {
        return res.status(400).json({ success: false, message: 'Warranty months must be non-negative.' });
      }
      updateData.warrantyMonths = months;
      updateData.warrantyYears = Math.floor(months / 12);
    } else if (warrantyYears !== undefined) {
      const years = parseInt(warrantyYears, 10);
      if (isNaN(years) || years < 0) {
        return res.status(400).json({ success: false, message: 'Warranty years must be non-negative.' });
      }
      months = years * 12;
      updateData.warrantyMonths = months;
      updateData.warrantyYears = years;
    }

    if (installedDate || warrantyMonths !== undefined || warrantyYears !== undefined) {
      updateData.warrantyExpiryDate = calculateWarrantyExpiry(instDate, months);
    }

    // Sync with Purchase Details if shop or product specs changed
    if (
      purchasedFrom !== undefined ||
      product !== undefined ||
      brand !== undefined ||
      model !== undefined
    ) {
      if (newShop) {
        const { item: syncedItem } = await syncPurchaseOnInstallation({
          shopName: newShop,
          product: newProduct,
          brand: newBrand,
          model: newModel,
          oldPurchaseItemId: existing.purchaseItemId
        });
        updateData.purchaseItemId = syncedItem ? syncedItem.itemId : null;
      }
    }

    const updated = await prisma.installation.update({
      where: { installationId: existing.installationId },
      data: updateData,
      include: {
        customer: true,
        billing: true,
        purchaseItem: {
          include: {
            shop: true
          }
        }
      }
    });

    await logActivity({
      userId: req.user.userId,
      action: 'UPDATE_INSTALLATION',
      description: `Updated installation ${updated.installationId} (${updated.product}).`,
      entityType: 'INSTALLATION',
      entityId: updated.installationId,
      ipAddress: req.ip
    });

    return res.status(200).json({
      success: true,
      message: 'Installation updated successfully.',
      data: enrichInstallation(updated)
    });
  } catch (error) {
    next(error);
  }
}

async function deleteInstallation(req, res, next) {
  try {
    const { id } = req.params;

    const installation = await prisma.installation.findFirst({
      where: {
        OR: [
          { installationId: id },
          { id: isNaN(parseInt(id, 10)) ? -1 : parseInt(id, 10) }
        ]
      },
      include: {
        billing: true,
        _count: {
          select: {
            serviceRequests: true
          }
        }
      }
    });

    if (!installation) {
      return res.status(404).json({ success: false, message: 'Installation record not found.' });
    }

    // Historical records protection: If billing or service requests exist, safely archive
    if (installation.billing || installation._count.serviceRequests > 0) {
      await prisma.installation.update({
        where: { installationId: installation.installationId },
        data: { isArchived: true }
      });

      await logActivity({
        userId: req.user.userId,
        action: 'ARCHIVE_INSTALLATION',
        description: `Archived installation ${installation.installationId} due to linked billing or service records.`,
        entityType: 'INSTALLATION',
        entityId: installation.installationId,
        ipAddress: req.ip
      });

      return res.status(200).json({
        success: true,
        message: 'Installation has linked billing/service history and has been safely archived.'
      });
    }

    // Safely decrement purchase item count if linked
    if (installation.purchaseItemId) {
      await decrementPurchaseItem(installation.purchaseItemId);
    }

    await prisma.installation.delete({
      where: { installationId: installation.installationId }
    });

    await logActivity({
      userId: req.user.userId,
      action: 'DELETE_INSTALLATION',
      description: `Deleted installation ${installation.installationId}.`,
      entityType: 'INSTALLATION',
      entityId: installation.installationId,
      ipAddress: req.ip
    });

    return res.status(200).json({
      success: true,
      message: 'Installation deleted successfully.'
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getInstallations,
  getInstallationById,
  createInstallation,
  updateInstallation,
  deleteInstallation
};
