const express = require('express');
const router = express.Router();
const {
  getBillings,
  getBillingById,
  getBillingByInstallationId,
  createBilling,
  addPayment,
  deleteBilling
} = require('../controllers/billingController');
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

router.use(authenticate);
router.use(authorize(['OWNER', 'ADMIN']));

router.get('/', getBillings);
router.get('/:id', getBillingById);
router.get('/by-installation/:installationId', getBillingByInstallationId);
router.post('/', createBilling);
router.post('/:id/payments', addPayment);
router.delete('/:id', deleteBilling);

module.exports = router;

