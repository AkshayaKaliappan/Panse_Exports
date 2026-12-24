const express = require('express');
const router = express.Router();
const { getDashboardData } = require('../controllers/dashboardController');
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

router.use(authenticate);
router.use(authorize(['OWNER', 'ADMIN', 'TECHNICIAN']));

router.get('/', getDashboardData);

module.exports = router;

