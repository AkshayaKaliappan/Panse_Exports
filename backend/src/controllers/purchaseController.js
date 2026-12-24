const prisma = require('../utils/prisma');
const { getNextId } = require('../utils/idGenerator');
const { logActivity } = require('../utils/logger');

async function getPurchases(req, res, next) {
  try {
    const { search = '' } = req.query;
    const q = search.trim();

    let shopWhere = {};
    if (q) {
      shopWhere = {
        OR: [
          { name: { contains: q } },
          { phone: { contains: q } },
          { address: { contains: q } },
          {
            items: {
              some: {
                OR: [
                  { productName: { contains: q } },
                  { brand: { contains: q } },
                  { model: { contains: q } }
                ]
              }
            }
          }
        ]
      };
    }

    const shops = await prisma.purchaseShop.findMany({
      where: shopWhere,
      include: {
        items: {
          include: {
            _count: {
              select: { installations: true }
            }
          },
          orderBy: { createdAt: 'desc' }
        }
      },
      orderBy: { name: 'asc' }
    });

    // Compute global metrics
    const totalShops = await prisma.purchaseShop.count();
    const allItems = await prisma.purchaseItem.findMany({
      select: { quantity: true }
    });
    const totalProducts = allItems.length;
    const totalQuantity = allItems.reduce((acc, curr) => acc + (curr.quantity || 0), 0);

    return res.status(200).json({
      success: true,
      data: {
        shops,
        summary: {
          totalShops,
          totalProducts,
          totalQuantity
        }
      }
    });
  } catch (error) {
    next(error);
  }
}

async function createShop(req, res, next) {
  try {
    const { name, phone, address } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Shop name is required.' });
    }

    const cleanName = name.trim();
    const existing = await prisma.purchaseShop.findFirst({
      where: { name: cleanName }
    });

    if (existing) {
      return res.status(400).json({
        success: false,
        message: `A shop with the name "${cleanName}" already exists.`
      });
    }

    const shopId = await getNextId('purchaseShop', 'SHOP', 'shopId');
    const shop = await prisma.purchaseShop.create({
      data: {
        shopId,
        name: cleanName,
        phone: phone ? phone.trim() : null,
        address: address ? address.trim() : null
      },
      include: {
        items: true
      }
    });

    await logActivity({
      userId: req.user.userId,
      action: 'CREATE_SHOP',
      description: `Created shop ${shop.name} (${shop.shopId}).`,
      entityType: 'PURCHASE_SHOP',
      entityId: shop.shopId,
      ipAddress: req.ip
    });

    return res.status(201).json({
      success: true,
      message: 'Shop created successfully.',
      data: shop
    });
  } catch (error) {
    next(error);
  }
}

async function updateShop(req, res, next) {
  try {
    const { shopId } = req.params;
    const { name, phone, address } = req.body;

    const existing = await prisma.purchaseShop.findFirst({
      where: {
        OR: [
          { shopId },
          { id: isNaN(parseInt(shopId, 10)) ? -1 : parseInt(shopId, 10) }
        ]
      }
    });

    if (!existing) {
      return res.status(404).json({ success: false, message: 'Shop not found.' });
    }

    const updateData = {};
    if (name && name.trim()) {
      const cleanName = name.trim();
      const duplicate = await prisma.purchaseShop.findFirst({
        where: {
          name: cleanName,
          NOT: { shopId: existing.shopId }
        }
      });
      if (duplicate) {
        return res.status(400).json({
          success: false,
          message: `Another shop with name "${cleanName}" already exists.`
        });
      }
      updateData.name = cleanName;

      // Also update purchasedFrom on installations linked through this shop's items
      const shopItems = await prisma.purchaseItem.findMany({
        where: { shopId: existing.shopId },
        select: { itemId: true }
      });
      const itemIds = shopItems.map(i => i.itemId);
      if (itemIds.length > 0) {
        await prisma.installation.updateMany({
          where: { purchaseItemId: { in: itemIds } },
          data: { purchasedFrom: cleanName }
        });
      }
    }

    if (phone !== undefined) updateData.phone = phone ? phone.trim() : null;
    if (address !== undefined) updateData.address = address ? address.trim() : null;

    const updated = await prisma.purchaseShop.update({
      where: { shopId: existing.shopId },
      data: updateData,
      include: {
        items: true
      }
    });

    await logActivity({
      userId: req.user.userId,
      action: 'UPDATE_SHOP',
      description: `Updated shop ${updated.name} (${updated.shopId}).`,
      entityType: 'PURCHASE_SHOP',
      entityId: updated.shopId,
      ipAddress: req.ip
    });

    return res.status(200).json({
      success: true,
      message: 'Shop updated successfully.',
      data: updated
    });
  } catch (error) {
    next(error);
  }
}

async function deleteShop(req, res, next) {
  try {
    const { shopId } = req.params;

    const existing = await prisma.purchaseShop.findFirst({
      where: {
        OR: [
          { shopId },
          { id: isNaN(parseInt(shopId, 10)) ? -1 : parseInt(shopId, 10) }
        ]
      },
      include: {
        items: true
      }
    });

    if (!existing) {
      return res.status(404).json({ success: false, message: 'Shop not found.' });
    }

    // Safe unlinking: ensure all installations referencing items in this shop have purchaseItemId set to null
    const itemIds = existing.items.map(i => i.itemId);
    if (itemIds.length > 0) {
      await prisma.installation.updateMany({
        where: { purchaseItemId: { in: itemIds } },
        data: { purchaseItemId: null }
      });
      // Delete items
      await prisma.purchaseItem.deleteMany({
        where: { shopId: existing.shopId }
      });
    }

    await prisma.purchaseShop.delete({
      where: { shopId: existing.shopId }
    });

    await logActivity({
      userId: req.user.userId,
      action: 'DELETE_SHOP',
      description: `Deleted shop ${existing.name} (${existing.shopId}). Linked installations preserved safely.`,
      entityType: 'PURCHASE_SHOP',
      entityId: existing.shopId,
      ipAddress: req.ip
    });

    return res.status(200).json({
      success: true,
      message: 'Shop deleted successfully. All linked installations have been safely preserved.'
    });
  } catch (error) {
    next(error);
  }
}

async function createPurchaseItem(req, res, next) {
  try {
    const { shopId, productName, brand, model, quantity = 1, unitPrice, notes } = req.body;

    if (!shopId || !productName || !brand || !model) {
      return res.status(400).json({
        success: false,
        message: 'Shop, product name, brand, and model are required.'
      });
    }

    const shop = await prisma.purchaseShop.findUnique({
      where: { shopId }
    });

    if (!shop) {
      return res.status(404).json({ success: false, message: 'Shop not found.' });
    }

    const cleanProduct = productName.trim();
    const cleanBrand = brand.trim();
    const cleanModel = model.trim();
    const qty = parseInt(quantity, 10) || 1;

    // Check if item already exists under this shop
    const existing = await prisma.purchaseItem.findFirst({
      where: {
        shopId,
        productName: cleanProduct,
        brand: cleanBrand,
        model: cleanModel
      }
    });

    let item;
    if (existing) {
      item = await prisma.purchaseItem.update({
        where: { id: existing.id },
        data: {
          quantity: existing.quantity + qty,
          unitPrice: unitPrice !== undefined ? unitPrice : existing.unitPrice,
          notes: notes !== undefined ? notes : existing.notes
        }
      });
    } else {
      const itemId = await getNextId('purchaseItem', 'PITEM', 'itemId');
      item = await prisma.purchaseItem.create({
        data: {
          itemId,
          shopId,
          productName: cleanProduct,
          brand: cleanBrand,
          model: cleanModel,
          quantity: qty,
          unitPrice: unitPrice ? parseFloat(unitPrice) : null,
          notes: notes ? notes.trim() : null
        }
      });
    }

    await logActivity({
      userId: req.user.userId,
      action: 'CREATE_PURCHASE_ITEM',
      description: `Added product ${item.productName} (${item.brand} - ${item.model}) to shop ${shop.name}.`,
      entityType: 'PURCHASE_ITEM',
      entityId: item.itemId,
      ipAddress: req.ip
    });

    return res.status(201).json({
      success: true,
      message: 'Product added successfully.',
      data: item
    });
  } catch (error) {
    next(error);
  }
}

async function updatePurchaseItem(req, res, next) {
  try {
    const { itemId } = req.params;
    const { productName, brand, model, quantity, unitPrice, notes } = req.body;

    const existing = await prisma.purchaseItem.findFirst({
      where: {
        OR: [
          { itemId },
          { id: isNaN(parseInt(itemId, 10)) ? -1 : parseInt(itemId, 10) }
        ]
      }
    });

    if (!existing) {
      return res.status(404).json({ success: false, message: 'Product record not found.' });
    }

    const updateData = {};
    if (productName) updateData.productName = productName.trim();
    if (brand) updateData.brand = brand.trim();
    if (model) updateData.model = model.trim();
    if (quantity !== undefined) {
      const qty = parseInt(quantity, 10);
      if (isNaN(qty) || qty < 0) {
        return res.status(400).json({ success: false, message: 'Quantity must be non-negative.' });
      }
      updateData.quantity = qty;
    }
    if (unitPrice !== undefined) {
      updateData.unitPrice = unitPrice ? parseFloat(unitPrice) : null;
    }
    if (notes !== undefined) {
      updateData.notes = notes ? notes.trim() : null;
    }

    const updated = await prisma.purchaseItem.update({
      where: { itemId: existing.itemId },
      data: updateData
    });

    await logActivity({
      userId: req.user.userId,
      action: 'UPDATE_PURCHASE_ITEM',
      description: `Updated product ${updated.productName} (${updated.itemId}).`,
      entityType: 'PURCHASE_ITEM',
      entityId: updated.itemId,
      ipAddress: req.ip
    });

    return res.status(200).json({
      success: true,
      message: 'Product updated successfully.',
      data: updated
    });
  } catch (error) {
    next(error);
  }
}

async function deletePurchaseItem(req, res, next) {
  try {
    const { itemId } = req.params;

    const existing = await prisma.purchaseItem.findFirst({
      where: {
        OR: [
          { itemId },
          { id: isNaN(parseInt(itemId, 10)) ? -1 : parseInt(itemId, 10) }
        ]
      }
    });

    if (!existing) {
      return res.status(404).json({ success: false, message: 'Product record not found.' });
    }

    // Unlink any installations before deleting
    await prisma.installation.updateMany({
      where: { purchaseItemId: existing.itemId },
      data: { purchaseItemId: null }
    });

    await prisma.purchaseItem.delete({
      where: { itemId: existing.itemId }
    });

    await logActivity({
      userId: req.user.userId,
      action: 'DELETE_PURCHASE_ITEM',
      description: `Deleted product ${existing.productName} (${existing.itemId}).`,
      entityType: 'PURCHASE_ITEM',
      entityId: existing.itemId,
      ipAddress: req.ip
    });

    return res.status(200).json({
      success: true,
      message: 'Product deleted successfully. Linked installations preserved safely.'
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getPurchases,
  createShop,
  updateShop,
  deleteShop,
  createPurchaseItem,
  updatePurchaseItem,
  deletePurchaseItem
};

