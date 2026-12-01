const express = require('express');
const router = express.Router();
const {
  getMyJobs,
  toggleDutyStatus,
  startJob,
  completeJob,
  getMyHistory,
  submitFieldQuote,
} = require('../controllers/technicianController');
const { protect, technicianOnly } = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');

router.get('/my-jobs', protect, technicianOnly, getMyJobs);
router.put('/duty-status', protect, technicianOnly, toggleDutyStatus);
router.put('/jobs/:id/start', protect, technicianOnly, startJob);
router.put('/jobs/:id/complete', protect, technicianOnly, upload.single('after_photo'), completeJob);
router.get('/history', protect, technicianOnly, getMyHistory);
router.post('/jobs/:id/submit-quote', protect, technicianOnly, upload.array('quote_items'), submitFieldQuote);

module.exports = router;