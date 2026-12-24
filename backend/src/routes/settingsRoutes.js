const express = require('express');
const router = express.Router();
const { getSettings, updateSettings } = require('../controllers/settingsController');
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

router.use(authenticate);

router.get('/', getSettings);
router.put('/', authorize(['OWNER', 'ADMIN']), updateSettings);

module.exports = router;

