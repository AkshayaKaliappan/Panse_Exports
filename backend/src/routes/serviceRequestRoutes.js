const express = require('express');
const router = express.Router();
const {
  getServiceRequests,
  getServiceRequestById,
  createServiceRequest,
  updateServiceRequest,
  completeServiceRequest,
  reopenServiceRequest,
  deleteServiceRequest
} = require('../controllers/serviceRequestController');
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

router.use(authenticate);

// All three roles can view service requests (technicians filtered by assignment in controller)
router.get('/', authorize(['OWNER', 'ADMIN', 'TECHNICIAN']), getServiceRequests);
router.get('/:id', authorize(['OWNER', 'ADMIN', 'TECHNICIAN']), getServiceRequestById);

// Technicians (for own assigned requests) and OWNER/ADMIN can complete a service request with review
router.post('/:id/complete', authorize(['OWNER', 'ADMIN', 'TECHNICIAN']), completeServiceRequest);

// Only OWNER and ADMIN can create, update, reopen, or delete service requests
router.post('/', authorize(['OWNER', 'ADMIN']), createServiceRequest);
router.put('/:id', authorize(['OWNER', 'ADMIN']), updateServiceRequest);
router.post('/:id/reopen', authorize(['OWNER', 'ADMIN']), reopenServiceRequest);
router.delete('/:id', authorize(['OWNER', 'ADMIN']), deleteServiceRequest);

module.exports = router;

