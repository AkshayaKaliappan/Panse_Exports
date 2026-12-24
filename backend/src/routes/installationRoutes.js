const express = require('express');
const router = express.Router();
const {
  getInstallations,
  getInstallationById,
  createInstallation,
  updateInstallation,
  deleteInstallation
} = require('../controllers/installationController');
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

router.use(authenticate);
router.use(authorize(['OWNER', 'ADMIN']));

router.get('/', getInstallations);
router.get('/:id', getInstallationById);
router.post('/', createInstallation);
router.put('/:id', updateInstallation);
router.delete('/:id', deleteInstallation);

module.exports = router;

