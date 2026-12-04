// backend/src/controllers/applianceController.js
const pool = require('../config/db');
const { getUploadedImageUrl } = require('../middleware/uploadMiddleware');

let columnChecked = false;
const ensureApplianceImageColumn = async () => {
  if (columnChecked) return;
  try {
    await pool.query(
      'ALTER TABLE customer_appliances ADD COLUMN appliance_image VARCHAR(500) NULL'
    );
  } catch (err) {
    if (err.errno !== 1060) {
      console.warn('appliance_image column check:', err.message);
    }
  }
  columnChecked = true;
};

// @desc    Get saved appliances for logged-in customer
// @route   GET /api/appliances
// @access  Private (Customer)
const getMyAppliances = async (req, res) => {
  try {
    await ensureApplianceImageColumn();
    const [rows] = await pool.query(
      'SELECT * FROM customer_appliances WHERE customer_id = ? ORDER BY created_at DESC',
      [req.user.user_id]
    );
    res.json(rows);
  } catch (err) {
    console.error('Get appliances error:', err);
    res.status(500).json({ message: 'Failed to fetch saved appliances.' });
  }
};

// @desc    Save a new appliance to customer's My Appliances garage
// @route   POST /api/appliances
// @access  Private (Customer)
const addAppliance = async (req, res) => {
  try {
    await ensureApplianceImageColumn();
    const { appliance_type, brand_model, serial_number, purchase_year } = req.body;
    if (!appliance_type) {
      return res.status(400).json({ message: 'Appliance type is required.' });
    }

    const appliance_image = getUploadedImageUrl(req.file);

    const [result] = await pool.query(
      `INSERT INTO customer_appliances (customer_id, appliance_type, brand_model, serial_number, purchase_year, appliance_image)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        req.user.user_id,
        appliance_type.trim(),
        (brand_model || '').trim() || null,
        (serial_number || '').trim() || null,
        (purchase_year || '').trim() || null,
        appliance_image,
      ]
    );

    res.status(201).json({
      message: 'Appliance saved to your garage.',
      appliance_id: result.insertId,
      appliance_image,
    });
  } catch (err) {
    console.error('Add appliance error:', err);
    res.status(500).json({ message: 'Failed to save appliance.' });
  }
};

// @desc    Update a saved appliance
// @route   PUT /api/appliances/:id
// @access  Private (Customer)
const updateAppliance = async (req, res) => {
  try {
    await ensureApplianceImageColumn();
    const { appliance_type, brand_model, serial_number, purchase_year, remove_image } = req.body;
    if (!appliance_type || !(brand_model || '').trim()) {
      return res.status(400).json({ message: 'Appliance type and brand/model are required.' });
    }

    const [[existing]] = await pool.query(
      'SELECT * FROM customer_appliances WHERE appliance_id = ? AND customer_id = ?',
      [req.params.id, req.user.user_id]
    );
    if (!existing) {
      return res.status(404).json({ message: 'Saved appliance not found.' });
    }

    let nextImage = existing.appliance_image || null;
    if (req.file) {
      nextImage = getUploadedImageUrl(req.file);
    } else if (remove_image === 'true' || remove_image === true) {
      nextImage = null;
    }

    await pool.query(
      `UPDATE customer_appliances
       SET appliance_type = ?,
           brand_model = ?,
           serial_number = ?,
           purchase_year = COALESCE(?, purchase_year),
           appliance_image = ?
       WHERE appliance_id = ? AND customer_id = ?`,
      [
        appliance_type.trim(),
        brand_model.trim(),
        (serial_number || '').trim() || null,
        purchase_year ? String(purchase_year).trim() : null,
        nextImage,
        req.params.id,
        req.user.user_id,
      ]
    );

    res.json({ message: 'Appliance updated.', appliance_image: nextImage });
  } catch (err) {
    console.error('Update appliance error:', err);
    res.status(500).json({ message: 'Failed to update appliance.' });
  }
};

// @desc    Delete a saved appliance
// @route   DELETE /api/appliances/:id
// @access  Private (Customer)
const deleteAppliance = async (req, res) => {
  try {
    const [result] = await pool.query(
      'DELETE FROM customer_appliances WHERE appliance_id = ? AND customer_id = ?',
      [req.params.id, req.user.user_id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Saved appliance not found.' });
    }
    res.json({ message: 'Appliance removed.' });
  } catch (err) {
    console.error('Delete appliance error:', err);
    res.status(500).json({ message: 'Failed to remove appliance.' });
  }
};

module.exports = { getMyAppliances, addAppliance, updateAppliance, deleteAppliance };