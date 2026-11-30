// backend/src/controllers/inquiryController.js
const pool = require('../config/db');

// @desc    Public submits contact inquiry or feedback from Landing Page
// @route   POST /api/inquiries
// @access  Public
const createInquiry = async (req, res) => {
  try {
    const { name, email, subject, category, rating, message } = req.body;
    if (!name || !email || !message) {
      return res.status(400).json({ message: 'Name, email, and message are required.' });
    }

    const cleanCategory = category === 'Feedback' ? 'Feedback' : 'Inquiry';
    const cleanRating =
      cleanCategory === 'Feedback' && rating
        ? Math.min(5, Math.max(1, Number(rating)))
        : null;

    const [result] = await pool.query(
      `INSERT INTO inquiries (sender_name, sender_email, subject, category, rating, message)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        name.trim(),
        email.trim(),
        subject || (cleanCategory === 'Feedback' ? 'Customer Feedback' : 'General Inquiry'),
        cleanCategory,
        cleanRating,
        message.trim(),
      ]
    );

    res.status(201).json({
      message:
        cleanCategory === 'Feedback'
          ? 'Thank you for your feedback!'
          : 'Inquiry submitted successfully.',
      inquiry_id: result.insertId,
    });
  } catch (err) {
    console.error('Create inquiry error:', err);
    res.status(500).json({ message: 'Failed to submit inquiry.' });
  }
};

// @desc    Public fetches published customer feedback for Landing Page
// @route   GET /api/inquiries/published
// @access  Public
const getPublishedFeedback = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT inquiry_id, sender_name, rating, message, created_at
       FROM inquiries
       WHERE category = 'Feedback' AND is_published = 1
       ORDER BY created_at DESC
       LIMIT 6`
    );
    res.json(rows);
  } catch (err) {
    console.error('Get published feedback error:', err);
    res.status(500).json({ message: 'Failed to load published feedback.' });
  }
};

// @desc    Admin lists all inquiries and feedback
// @route   GET /api/inquiries
// @access  Private (Admin)
const getAllInquiries = async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT * FROM inquiries ORDER BY FIELD(status, "New", "Replied", "Resolved"), created_at DESC'
    );
    res.json(rows);
  } catch (err) {
    console.error('Get inquiries error:', err);
    res.status(500).json({ message: 'Failed to load inquiries.' });
  }
};

// @desc    Admin updates inquiry status, reply note, or landing-page publish state
// @route   PUT /api/inquiries/:id
// @access  Private (Admin)
const updateInquiry = async (req, res) => {
  try {
    const { status, admin_reply, is_published } = req.body;
    const publishFlag =
      typeof is_published === 'boolean' || is_published === 0 || is_published === 1
        ? Number(Boolean(is_published))
        : null;

    const [result] = await pool.query(
      `UPDATE inquiries 
       SET status = COALESCE(?, status), 
           admin_reply = COALESCE(?, admin_reply),
           is_published = COALESCE(?, is_published),
           replied_at = CASE WHEN ? IS NOT NULL THEN NOW() ELSE replied_at END
       WHERE inquiry_id = ?`,
      [status || null, admin_reply || null, publishFlag, admin_reply || null, req.params.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Inquiry not found.' });
    }

    res.json({ message: 'Inquiry updated.' });
  } catch (err) {
    console.error('Update inquiry error:', err);
    res.status(500).json({ message: 'Failed to update inquiry.' });
  }
};

// @desc    Admin deletes an inquiry or spam feedback
// @route   DELETE /api/inquiries/:id
// @access  Private (Admin)
const deleteInquiry = async (req, res) => {
  try {
    const [result] = await pool.query('DELETE FROM inquiries WHERE inquiry_id = ?', [
      req.params.id,
    ]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Inquiry not found.' });
    }
    res.json({ message: 'Record deleted.' });
  } catch (err) {
    console.error('Delete inquiry error:', err);
    res.status(500).json({ message: 'Failed to delete record.' });
  }
};

module.exports = {
  createInquiry,
  getPublishedFeedback,
  getAllInquiries,
  updateInquiry,
  deleteInquiry,
};