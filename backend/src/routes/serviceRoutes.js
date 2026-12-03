const express = require('express');
const router = express.Router();
const { protect, adminOnly } = require('../middleware/authMiddleware');
const {
  getServiceCategories,
  createServiceCategory,
  toggleServiceCategory,
  syncServiceCategories,
  deleteServiceCategory,
} = require('../controllers/serviceController');

router.get('/', getServiceCategories);
router.post('/', protect, adminOnly, createServiceCategory);
router.put('/sync', protect, adminOnly, syncServiceCategories);
router.put('/:id', protect, adminOnly, toggleServiceCategory);
router.delete('/:id', protect, adminOnly, deleteServiceCategory);

module.exports = router;