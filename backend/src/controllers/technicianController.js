const bcrypt = require('bcryptjs');
const pool = require('../config/db');
const logActivity = require('../utils/activityLogger');
const { sendUserEmail } = require('../utils/mailer');

const createNotification = async (userId, requestId, title, message) => {
  try {
    await pool.query(
      'INSERT INTO notifications (user_id, request_id, title, message) VALUES (?, ?, ?, ?)',
      [userId, requestId, title, message]
    );
  } catch (err) {
    console.error('Notification insert error:', err.message);
  }
};

// @desc    Admin lists all technicians & active/completed job counts
// @route   GET /api/admin/technicians
// @access  Private (Admin)
const getAllTechnicians = async (req, res) => {
  try {
    const [techs] = await pool.query(
      `SELECT u.user_id, u.full_name, u.email, u.phone_number, u.specialty, u.is_available,
              SUM(CASE WHEN r.status IN ('Quote Approved', 'Scheduled', 'In Progress') THEN 1 ELSE 0 END) AS active_jobs,
              SUM(CASE WHEN r.status = 'Completed' THEN 1 ELSE 0 END) AS completed_jobs
       FROM users u
       LEFT JOIN repair_requests r ON r.technician_id = u.user_id
       WHERE u.role = 'technician'
       GROUP BY u.user_id
       ORDER BY u.is_available DESC, u.full_name ASC`
    );
    res.json(techs);
  } catch (err) {
    console.error('Get technicians error:', err);
    res.status(500).json({ message: 'Failed to fetch technicians.' });
  }
};

// @desc    Admin creates a new technician account
// @route   POST /api/admin/technicians
// @access  Private (Admin)
const createTechnician = async (req, res) => {
  try {
    const { full_name, email, phone_number, phone, password, specialty } = req.body;
    const contactNumber = phone_number || phone || '';

    if (!full_name || !email || !password) {
      return res.status(400).json({ message: 'Full name, email, and password are required.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const [existing] = await pool.query(
      'SELECT user_id FROM users WHERE LOWER(TRIM(email)) = ?',
      [normalizedEmail]
    );
    if (existing.length > 0) {
      return res.status(409).json({ message: 'Email is already registered.' });
    }

    const hashed = await bcrypt.hash(password, 10);
    const [result] = await pool.query(
      `INSERT INTO users (full_name, email, phone_number, password_hash, role, specialty, is_available)
       VALUES (?, ?, ?, ?, 'technician', ?, 1)`,
      [full_name.trim(), normalizedEmail, contactNumber, hashed, specialty || 'General Appliances']
    );

    await logActivity(
      req.user.user_id,
      'Technician Onboarded',
      'Technicians',
      `Created technician account for ${full_name.trim()} (${specialty || 'General Appliances'}).`
    );

    res.status(201).json({
      message: 'Technician account created.',
      technician_id: result.insertId,
    });
  } catch (err) {
    console.error('Create technician error:', err);
    res.status(500).json({ message: 'Failed to create technician.' });
  }
};

// @desc    Admin activates or deactivates a technician (blocks deactivation if active jobs exist)
// @route   PUT /api/admin/technicians/:id/status
// @access  Private (Admin)
const toggleTechnicianStatus = async (req, res) => {
  const techId = req.params.id;
  const { is_available } = req.body;
  const nextStatus = Number(is_available) === 1 ? 1 : 0;

  try {
    const [[tech]] = await pool.query(
      "SELECT user_id, full_name FROM users WHERE user_id = ? AND role = 'technician'",
      [techId]
    );

    if (!tech) {
      return res.status(404).json({ message: 'Technician not found.' });
    }

    if (nextStatus === 0) {
      const [activeJobs] = await pool.query(
        `SELECT request_id FROM repair_requests
         WHERE technician_id = ? AND status IN ('Quote Approved', 'Scheduled', 'In Progress')`,
        [techId]
      );

      if (activeJobs.length > 0) {
        const ticketList = activeJobs.map((j) => `#${j.request_id}`).join(', ');
        return res.status(409).json({
          message: `Cannot deactivate ${tech.full_name} while assigned to active ticket(s): ${ticketList}. Reassign them first.`,
        });
      }
    }

    await pool.query('UPDATE users SET is_available = ? WHERE user_id = ?', [
      nextStatus,
      techId,
    ]);

    await logActivity(
      req.user.user_id,
      nextStatus === 1 ? 'Technician Activated' : 'Technician Deactivated',
      'Technicians',
      `${tech.full_name} marked as ${nextStatus === 1 ? 'Active' : 'Inactive'}.`
    );

    res.json({
      message: `${tech.full_name} is now ${nextStatus === 1 ? 'Active' : 'Inactive'}.`,
      is_available: nextStatus,
    });
  } catch (err) {
    console.error('Toggle technician status error:', err);
    res.status(500).json({ message: 'Failed to update technician status.' });
  }
};

// Helper: Parse a time window like "8:00 AM - 10:00 AM" into [startMinutes, endMinutes]
const parseTimeRange = (slot) => {
  if (!slot || typeof slot !== 'string') return null;
  const parts = slot.split('-').map((s) => s.trim());
  if (parts.length !== 2) return null;

  const toMinutes = (t) => {
    const match = t.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (!match) return null;
    let hours = Number(match[1]);
    const mins = Number(match[2]);
    const period = match[3].toUpperCase();
    if (period === 'PM' && hours !== 12) hours += 12;
    if (period === 'AM' && hours === 12) hours = 0;
    return hours * 60 + mins;
  };

  const start = toMinutes(parts[0]);
  const end = toMinutes(parts[1]);
  if (start === null || end === null || end <= start) return null;
  return [start, end];
};

// @desc    Admin assigns or reschedules technician & visit
// @route   PUT /api/admin/requests/:id/assign
// @access  Private (Admin)
const assignTechnician = async (req, res) => {
  try {
    const { technician_id, scheduled_date, scheduled_time, arrival_window, reschedule_reason } =
      req.body;
    const requestId = req.params.id;
    const timeSlot = scheduled_time || arrival_window || '8:00 AM - 10:00 AM';

    if (!technician_id || !scheduled_date) {
      return res.status(400).json({ message: 'Technician and scheduled date are required.' });
    }

    // Ensure technician is Active
    const [[techRow]] = await pool.query(
      "SELECT full_name, is_available FROM users WHERE user_id = ? AND role = 'technician'",
      [technician_id]
    );
    if (!techRow) {
      return res.status(404).json({ message: 'Selected technician not found.' });
    }
    if (Number(techRow.is_available) === 0) {
      return res.status(400).json({
        message: `${techRow.full_name} is currently Inactive and cannot be dispatched.`,
      });
    }

    const [existingBookings] = await pool.query(
      `SELECT request_id, scheduled_time FROM repair_requests
       WHERE technician_id = ?
         AND DATE(scheduled_date) = DATE(?)
         AND status IN ('Scheduled', 'In Progress', 'Quote Approved')
         AND request_id != ?`,
      [technician_id, scheduled_date, requestId]
    );

    const requestedRange = parseTimeRange(timeSlot);
    const conflict = existingBookings.find((b) => {
      if ((b.scheduled_time || '').trim().toLowerCase() === timeSlot.trim().toLowerCase()) {
        return true;
      }
      const bookedRange = parseTimeRange(b.scheduled_time);
      if (requestedRange && bookedRange) {
        return requestedRange[0] < bookedRange[1] && bookedRange[0] < requestedRange[1];
      }
      return false;
    });

    if (conflict) {
      return res.status(409).json({
        message: `Schedule conflict: ${techRow.full_name} is already booked on ${scheduled_date} (${conflict.scheduled_time}) for Ticket #${conflict.request_id}.`,
      });
    }

    const [[prevTicket]] = await pool.query(
      'SELECT customer_id, appliance_type, status, scheduled_date FROM repair_requests WHERE request_id = ?',
      [requestId]
    );

    const isReschedule =
      prevTicket && ['Scheduled', 'In Progress'].includes(prevTicket.status) && reschedule_reason;

    await pool.query(
      `UPDATE repair_requests
       SET technician_id = ?,
           scheduled_date = ?,
           scheduled_time = ?,
           status = 'Scheduled',
           admin_remarks = CASE WHEN ? IS NOT NULL AND ? != '' THEN CONCAT('Rescheduled: ', ?) ELSE admin_remarks END
       WHERE request_id = ?`,
      [
        technician_id,
        scheduled_date,
        timeSlot,
        reschedule_reason || null,
        reschedule_reason || '',
        reschedule_reason || '',
        requestId,
      ]
    );

    if (prevTicket) {
      const actionTitle = isReschedule
        ? 'Home-Service Visit Rescheduled'
        : 'Technician Assigned & Scheduled';
      const actionMsg = isReschedule
        ? `Your ${prevTicket.appliance_type} repair (#${requestId}) was moved to ${scheduled_date} (${timeSlot}) with ${techRow.full_name}. Reason: ${reschedule_reason}.`
        : `Your ${prevTicket.appliance_type} repair (#${requestId}) is scheduled for ${scheduled_date} (${timeSlot}) with ${techRow.full_name}.`;

      await createNotification(prevTicket.customer_id, requestId, actionTitle, actionMsg);
      sendUserEmail(pool, prevTicket.customer_id, `AUSE ${actionTitle} — Ticket #${requestId}`, actionMsg);

      await createNotification(
        technician_id,
        requestId,
        isReschedule ? 'Dispatch Schedule Updated' : 'New Repair Dispatch',
        `Ticket #${requestId} (${prevTicket.appliance_type}) scheduled on ${scheduled_date} (${timeSlot}).`
      );

      await logActivity(
        req.user.user_id,
        isReschedule ? 'Visit Rescheduled' : 'Technician Dispatched',
        'Dispatch',
        `Ticket #${requestId} assigned to ${techRow.full_name} for ${scheduled_date} (${timeSlot}).`
      );
    }

    res.json({
      message: isReschedule
        ? 'Visit rescheduled and customer notified.'
        : 'Technician assigned and visit scheduled.',
    });
  } catch (err) {
    console.error('Assign technician error:', err);
    res.status(500).json({ message: 'Failed to assign technician.' });
  }
};

// @desc    Technician gets assigned jobs
// @route   GET /api/technician/my-jobs
// @access  Private (Technician)
const getMyJobs = async (req, res) => {
  try {
    const techId = req.user.user_id || req.user.id;
    const [jobs] = await pool.query(
      `SELECT r.*, u.full_name AS customer_name, u.phone_number AS customer_phone
       FROM repair_requests r
       JOIN users u ON r.customer_id = u.user_id
       WHERE r.technician_id = ?
       ORDER BY FIELD(r.status, 'Scheduled', 'In Progress', 'Quote Approved', 'Completed'), r.scheduled_date ASC`,
      [techId]
    );
    res.json(jobs);
  } catch (err) {
    console.error('Get technician jobs error:', err);
    res.status(500).json({ message: 'Failed to load assigned jobs.' });
  }
};

// @desc    Technician marks physical work completed (enforces full payment settlement first)
// @route   PUT /api/technician/jobs/:id/complete
// @access  Private (Technician)
const completeJob = async (req, res) => {
  try {
    const techId = req.user.user_id || req.user.id;
    const { technician_notes, customer_signature } = req.body;
    const afterPhotoPath = req.file ? `/uploads/${req.file.filename}` : null;

    const [[ticket]] = await pool.query(
      `SELECT r.customer_id, r.appliance_type, r.estimated_cost,
              p.payment_id, p.total_amount, p.balance
       FROM repair_requests r
       LEFT JOIN payments p ON p.request_id = r.request_id
       WHERE r.request_id = ? AND r.technician_id = ?`,
      [req.params.id, techId]
    );

    if (!ticket) {
      return res.status(404).json({ message: 'Assigned job not found.' });
    }

    const balanceDue = ticket.payment_id
      ? Number(ticket.balance || 0)
      : Number(ticket.estimated_cost || 0);

    if (!ticket.payment_id || Number(ticket.total_amount || 0) <= 0 || balanceDue > 0) {
      return res.status(400).json({
        message: `Cannot mark Ticket #${req.params.id} as Completed while ₱${balanceDue.toLocaleString('en-PH', { minimumFractionDigits: 2 })} remains unpaid. Ask the admin to record full payment first.`,
      });
    }

    await pool.query(
      `UPDATE repair_requests
       SET status = 'Completed',
           technician_notes = COALESCE(?, technician_notes),
           after_photo = COALESCE(?, after_photo),
           customer_signature = COALESCE(?, customer_signature),
           completed_at = NOW(),
           warranty_expires_at = DATE_ADD(NOW(), INTERVAL 30 DAY)
       WHERE request_id = ? AND technician_id = ?`,
      [
        technician_notes || null,
        afterPhotoPath,
        customer_signature || null,
        req.params.id,
        techId,
      ]
    );

    await createNotification(
      ticket.customer_id,
      req.params.id,
      'Repair Completed (30-Day Warranty Active)',
      `Your ${ticket.appliance_type} repair (#${req.params.id}) is Completed. Your 30-day service warranty is now active.`
    );
    sendUserEmail(
      pool,
      ticket.customer_id,
      `AUSE Repair Completed — Ticket #${req.params.id}`,
      `Your ${ticket.appliance_type} repair (#${req.params.id}) has been completed! Your 30-day workmanship warranty is now active. You can download your Official Receipt and leave a review in your AUSE Customer Portal.`
    );

    await logActivity(
      techId,
      'Repair Completed',
      'Repair Requests',
      `Technician completed Ticket #${req.params.id} (${ticket.appliance_type}).`
    );

    res.json({ message: 'Job marked as Completed with 30-day warranty.' });
  } catch (err) {
    console.error('Complete technician job error:', err);
    res.status(500).json({ message: 'Failed to complete job.' });
  }
};

// @desc    Admin views a specific technician's active & completed repairs (for review/reassignment)
// @route   GET /api/admin/technicians/:id/jobs
// @access  Private (Admin)
const getTechnicianJobs = async (req, res) => {
  try {
    const techId = req.params.id;
    const [[tech]] = await pool.query(
      "SELECT user_id, full_name, specialty, is_available FROM users WHERE user_id = ? AND role = 'technician'",
      [techId]
    );

    if (!tech) {
      return res.status(404).json({ message: 'Technician not found.' });
    }

    const [jobs] = await pool.query(
      `SELECT r.request_id, r.appliance_type, r.brand_model, r.service_address,
              r.scheduled_date, r.scheduled_time, r.status, r.estimated_cost, r.completed_at,
              u.full_name AS customer_name, u.phone_number AS customer_phone
       FROM repair_requests r
       JOIN users u ON r.customer_id = u.user_id
       WHERE r.technician_id = ?
       ORDER BY FIELD(r.status, 'In Progress', 'Scheduled', 'Quote Approved', 'Completed', 'Cancelled'),
                r.scheduled_date ASC, r.created_at DESC`,
      [techId]
    );

    res.json({ technician: tech, jobs });
  } catch (err) {
    console.error('Get technician jobs (admin) error:', err);
    res.status(500).json({ message: 'Failed to load technician repair history.' });
  }
};

module.exports = {
  getAllTechnicians,
  createTechnician,
  toggleTechnicianStatus,
  getTechnicianJobs,
  assignTechnician,
  getMyJobs,
  completeJob,
};