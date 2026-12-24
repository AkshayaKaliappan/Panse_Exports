const express = require('express');
const router = express.Router();
const {
  getPurchases,
  createShop,
  updateShop,
  deleteShop,
  createPurchaseItem,
  updatePurchaseItem,
  deletePurchaseItem
} = require('../controllers/purchaseController');
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

router.use(authenticate);
router.use(authorize(['OWNER', 'ADMIN']));

router.get('/', getPurchases);
router.post('/shops', createShop);
router.put('/shops/:shopId', updateShop);
router.delete('/shops/:shopId', deleteShop);

router.post('/items', createPurchaseItem);
router.put('/items/:itemId', updatePurchaseItem);
router.delete('/items/:itemId', deletePurchaseItem);

module.exports = router;

