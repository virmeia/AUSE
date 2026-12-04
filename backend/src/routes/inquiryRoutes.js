const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const {
  createInquiry,
  getPublishedFeedback,
  getAllInquiries,
  updateInquiry,
  deleteInquiry,
} = require('../controllers/inquiryController');
const { protect, adminOnly } = require('../middleware/authMiddleware');

const inquiryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many submissions from your IP. Please wait a few minutes.' },
});

// Public contact form submission
router.post('/', inquiryLimiter, createInquiry);
router.get('/published', getPublishedFeedback);

// Admin inquiry management
router.get('/', protect, adminOnly, getAllInquiries);
router.put('/:id', protect, adminOnly, updateInquiry);
router.delete('/:id', protect, adminOnly, deleteInquiry);

module.exports = router;