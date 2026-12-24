const express = require('express');
const router = express.Router();
const {
  getFollowUps,
  updateFollowUpStatus,
  addFollowUpNote,
  clearAllFollowUps
} = require('../controllers/followUpController');
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

router.use(authenticate);
router.use(authorize(['OWNER', 'ADMIN', 'TECHNICIAN']));

router.get('/', getFollowUps);
router.put('/:id/status', updateFollowUpStatus);
router.post('/:id/notes', addFollowUpNote);
router.delete('/', authorize(['OWNER', 'ADMIN']), clearAllFollowUps);

module.exports = router;

