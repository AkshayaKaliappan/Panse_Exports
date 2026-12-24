const express = require('express');
const router = express.Router();
const { getReportData, exportReportExcel } = require('../controllers/reportController');
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

router.use(authenticate);
router.use(authorize(['OWNER', 'ADMIN']));

router.get('/', getReportData);
router.get('/export/excel', exportReportExcel);

module.exports = router;

