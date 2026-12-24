const prisma = require('./prisma');
const { getNextId } = require('./idGenerator');

async function syncPurchaseOnInstallation({
  shopName,
  product,
  brand,
  model,
  oldPurchaseItemId = null
}) {
  if (!shopName || !shopName.trim()) {
    // If no shop name, if old purchase item existed, decrement it
    if (oldPurchaseItemId) {
      await decrementPurchaseItem(oldPurchaseItemId);
    }
    return { shop: null, item: null };
  }

  const cleanShop = shopName.trim();
  const cleanProduct = (product || '').trim();
  const cleanBrand = (brand || '').trim();
  const cleanModel = (model || '').trim();

  // Find or create shop
  let shop = await prisma.purchaseShop.findFirst({
    where: { name: cleanShop }
  });

  if (!shop) {
    const shopId = await getNextId('purchaseShop', 'SHOP', 'shopId');
    shop = await prisma.purchaseShop.create({
      data: {
        shopId,
        name: cleanShop
      }
    });
  }

  // Find or create purchase item under this shop
  let item = await prisma.purchaseItem.findFirst({
    where: {
      shopId: shop.shopId,
      productName: cleanProduct,
      brand: cleanBrand,
      model: cleanModel
    }
  });

  if (item) {
    // If we're updating and it's the exact same item, don't double count
    if (oldPurchaseItemId !== item.itemId) {
      // Decrement the old one if changed
      if (oldPurchaseItemId) {
        await decrementPurchaseItem(oldPurchaseItemId);
      }
      // Increment the current one
      item = await prisma.purchaseItem.update({
        where: { id: item.id },
        data: { quantity: { increment: 1 } }
      });
    }
  } else {
    // Decrement the old one if changed
    if (oldPurchaseItemId) {
      await decrementPurchaseItem(oldPurchaseItemId);
    }
    const itemId = await getNextId('purchaseItem', 'PITEM', 'itemId');
    item = await prisma.purchaseItem.create({
      data: {
        itemId,
        shopId: shop.shopId,
        productName: cleanProduct,
        brand: cleanBrand,
        model: cleanModel,
        quantity: 1
      }
    });
  }

  return { shop, item };
}

async function decrementPurchaseItem(itemId) {
  if (!itemId) return;
  try {
    const item = await prisma.purchaseItem.findUnique({
      where: { itemId }
    });
    if (item) {
      const newQty = Math.max(0, item.quantity - 1);
      await prisma.purchaseItem.update({
        where: { itemId },
        data: { quantity: newQty }
      });
    }
  } catch (err) {
    console.error('Error decrementing purchase item:', err);
  }
}

module.exports = {
  syncPurchaseOnInstallation,
  decrementPurchaseItem
};

