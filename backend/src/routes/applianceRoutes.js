// backend/src/routes/applianceRoutes.js
const express = require('express');
const router = express.Router();
const {
  getMyAppliances,
  addAppliance,
  updateAppliance,
  deleteAppliance,
} = require('../controllers/applianceController');
const { protect } = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');

router.get('/', protect, getMyAppliances);
router.post('/', protect, upload.single('appliance_image'), addAppliance);
router.put('/:id', protect, upload.single('appliance_image'), updateAppliance);
router.delete('/:id', protect, deleteAppliance);

module.exports = router;