const express = require('express');
const router = express.Router();
const {
  createInquiry,
  getPublishedFeedback,
  getAllInquiries,
  updateInquiry,
  deleteInquiry,
} = require('../controllers/inquiryController');
const { protect, adminOnly } = require('../middleware/authMiddleware');

// Public contact form submission
router.post('/', createInquiry);
router.get('/published', getPublishedFeedback);

// Admin inquiry management
router.get('/', protect, adminOnly, getAllInquiries);
router.put('/:id', protect, adminOnly, updateInquiry);
router.delete('/:id', protect, adminOnly, deleteInquiry);

module.exports = router;