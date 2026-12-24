const express = require('express');
const router = express.Router();
const { getUsers, createUser, updateUser, deactivateAndDeleteUser } = require('../controllers/userController');
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

router.use(authenticate);
router.use(authorize(['OWNER']));

router.get('/', getUsers);
router.post('/', createUser);
router.put('/:id', updateUser);
router.delete('/:id', deactivateAndDeleteUser);

module.exports = router;

