const express = require('express');
const router = express.Router();
const { getActivityLogs, clearActivityLogs } = require('../controllers/activityController');
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

router.use(authenticate);
router.use(authorize(['OWNER', 'ADMIN']));

router.get('/', getActivityLogs);
router.delete('/', clearActivityLogs);

module.exports = router;

