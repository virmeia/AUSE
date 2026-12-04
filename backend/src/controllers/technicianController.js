const bcrypt = require('bcryptjs');
const pool = require('../config/db');
const logActivity = require('../utils/activityLogger');
const { sendUserEmail } = require('../utils/mailer');
const { createNotification } = require('../utils/notificationHelper');
const { getUploadedImageUrl } = require('../middleware/uploadMiddleware');

const getManilaNow = () =>
  new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Manila' }));

const getManilaTodayStr = () => {
  const now = getManilaNow();
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-');
};

// @desc    Admin lists all technicians & active/completed job counts
// @route   GET /api/admin/technicians
// @access  Private (Admin)
const getAllTechnicians = async (req, res) => {
  try {
    const [techs] = await pool.query(
      `SELECT u.user_id, u.full_name, u.email, u.phone_number, u.specialty, u.is_available, u.duty_status,
              SUM(CASE WHEN r.status IN ('Quote Approved', 'Scheduled', 'In Progress') THEN 1 ELSE 0 END) AS active_jobs,
              SUM(CASE WHEN r.status = 'Completed' THEN 1 ELSE 0 END) AS completed_jobs
       FROM users u
       LEFT JOIN repair_requests r ON r.technician_id = u.user_id
       WHERE u.role = 'technician'
       GROUP BY u.user_id
       ORDER BY u.is_available DESC, u.duty_status ASC, u.full_name ASC`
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
    const contactNumber = (phone_number || phone || '').trim();

    if (!full_name || !email || !password) {
      return res.status(400).json({ message: 'Full name, email, and password are required.' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ message: 'Temporary password must be at least 6 characters.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const [existing] = await pool.query(
      'SELECT user_id FROM users WHERE LOWER(TRIM(email)) = ?',
      [normalizedEmail]
    );
    if (existing.length > 0) {
      return res.status(409).json({
        message: `The email "${normalizedEmail}" is already registered in the system.`,
      });
    }

    const hashed = await bcrypt.hash(password, 10);
    const [result] = await pool.query(
      `INSERT INTO users (full_name, email, phone_number, password_hash, role, specialty, default_address, is_available, duty_status)
       VALUES (?, ?, ?, ?, 'technician', ?, '', 1, 'On Duty')`,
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
    res.status(500).json({
      message: err.sqlMessage || err.message || 'Failed to create technician.',
    });
  }
};

// @desc    Admin edits a technician's profile details (and optionally resets password)
// @route   PUT /api/admin/technicians/:id
// @access  Private (Admin)
const updateTechnician = async (req, res) => {
  try {
    const techId = req.params.id;
    const { full_name, email, phone_number, specialty, new_password, password } = req.body;
    const rawNewPassword = (new_password || password || '').trim();

    if (!full_name || !email) {
      return res.status(400).json({ message: 'Full name and email are required.' });
    }
    if (rawNewPassword && rawNewPassword.length < 6) {
      return res.status(400).json({
        message: 'New password must be at least 6 characters.',
      });
    }

    const [[tech]] = await pool.query(
      "SELECT user_id, full_name FROM users WHERE user_id = ? AND role = 'technician'",
      [techId]
    );
    if (!tech) {
      return res.status(404).json({ message: 'Technician not found.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const [duplicate] = await pool.query(
      'SELECT user_id FROM users WHERE LOWER(TRIM(email)) = ? AND user_id != ?',
      [normalizedEmail, techId]
    );
    if (duplicate.length > 0) {
      return res.status(409).json({
        message: `The email "${normalizedEmail}" is already used by another account.`,
      });
    }

    if (rawNewPassword) {
      const hashed = await bcrypt.hash(rawNewPassword, 10);
      await pool.query(
        `UPDATE users
         SET full_name = ?, email = ?, phone_number = ?, specialty = ?, password_hash = ?
         WHERE user_id = ? AND role = 'technician'`,
        [
          full_name.trim(),
          normalizedEmail,
          (phone_number || '').trim(),
          specialty || 'General Appliances',
          hashed,
          techId,
        ]
      );
    } else {
      await pool.query(
        `UPDATE users
         SET full_name = ?, email = ?, phone_number = ?, specialty = ?
         WHERE user_id = ? AND role = 'technician'`,
        [
          full_name.trim(),
          normalizedEmail,
          (phone_number || '').trim(),
          specialty || 'General Appliances',
          techId,
        ]
      );
    }

    await logActivity(
      req.user.user_id,
      rawNewPassword ? 'Technician Updated & Password Reset' : 'Technician Updated',
      'Technicians',
      rawNewPassword
        ? `Updated profile details and reset password for technician ${full_name.trim()}.`
        : `Updated profile details for technician ${full_name.trim()} (${specialty || 'General Appliances'}).`
    );

    res.json({
      message: rawNewPassword
        ? 'Technician details updated and password reset successfully.'
        : 'Technician details updated successfully.',
    });
  } catch (err) {
    console.error('Update technician error:', err);
    res.status(500).json({ message: err.sqlMessage || 'Failed to update technician details.' });
  }
};

// @desc    Admin activates or deactivates a technician account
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

    // Validate date & time slot are not in the past (Asia/Manila)
    const nowManila = getManilaNow();
    const todayLocal = getManilaTodayStr();
    if (scheduled_date < todayLocal) {
      return res.status(400).json({ message: 'Scheduled date cannot be in the past.' });
    }
    const requestedRange = parseTimeRange(timeSlot);
    if (scheduled_date === todayLocal && requestedRange) {
      const currentMinutes = nowManila.getHours() * 60 + nowManila.getMinutes();
      if (currentMinutes >= requestedRange[0]) {
        return res.status(400).json({
          message: `The ${timeSlot} arrival window has already passed for today. Please choose a later slot or future date.`,
        });
      }
    }

    const [[techRow]] = await pool.query(
      "SELECT full_name, is_available FROM users WHERE user_id = ? AND role = 'technician'",
      [technician_id]
    );
    if (!techRow) {
      return res.status(404).json({ message: 'Selected technician not found.' });
    }
    if (Number(techRow.is_available) === 0) {
      return res.status(400).json({
        message: `${techRow.full_name}'s account is deactivated and cannot be dispatched.`,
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
           reminder_24h_sent = 0,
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
      // Customer-friendly notification without internal ticket ID
      const customerMsg = isReschedule
        ? `Your ${prevTicket.appliance_type} repair visit was moved to ${scheduled_date} (${timeSlot}) with ${techRow.full_name}. Reason: ${reschedule_reason}.`
        : `Your ${prevTicket.appliance_type} repair visit is scheduled for ${scheduled_date} (${timeSlot}) with ${techRow.full_name}.`;

      await createNotification(prevTicket.customer_id, requestId, actionTitle, customerMsg);
      sendUserEmail(pool, prevTicket.customer_id, `AUSE ${actionTitle} — ${prevTicket.appliance_type}`, customerMsg);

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

// @desc    Technician gets assigned jobs with billing & quotation details
// @route   GET /api/technician/my-jobs
// @access  Private (Technician)
const getMyJobs = async (req, res) => {
  try {
    const techId = req.user.user_id || req.user.id;
    const [[techInfo]] = await pool.query(
      'SELECT user_id, full_name, specialty, duty_status FROM users WHERE user_id = ?',
      [techId]
    );

    const [jobs] = await pool.query(
      `SELECT r.*,
              u.full_name AS customer_name,
              u.phone_number AS customer_phone,
              p.payment_id,
              p.total_amount,
              p.amount_paid,
              p.balance,
              p.payment_method,
              p.payment_status
       FROM repair_requests r
       JOIN users u ON r.customer_id = u.user_id
       LEFT JOIN payments p ON p.request_id = r.request_id
       WHERE r.technician_id = ?
       ORDER BY FIELD(r.status, 'In Progress', 'Scheduled', 'Quote Approved', 'Completed'), r.scheduled_date ASC`,
      [techId]
    );

    if (jobs.length > 0) {
      const ids = jobs.map((j) => j.request_id);
      const [items] = await pool.query(
        'SELECT * FROM quotation_items WHERE request_id IN (?) ORDER BY item_id ASC',
        [ids]
      );
      const itemsByReq = items.reduce((acc, item) => {
        if (!acc[item.request_id]) acc[item.request_id] = [];
        acc[item.request_id].push(item);
        return acc;
      }, {});
      jobs.forEach((j) => {
        j.quotation_items = itemsByReq[j.request_id] || [];
      });
    }

    res.json({
      duty_status: techInfo?.duty_status || 'On Duty',
      specialty: techInfo?.specialty || 'General Appliances',
      jobs,
    });
  } catch (err) {
    console.error('Get technician jobs error:', err);
    res.status(500).json({ message: 'Failed to load assigned jobs.' });
  }
};

// @desc    Technician toggles own On-Duty / Off-Duty shift status
// @route   PUT /api/technician/duty-status
// @access  Private (Technician)
const toggleDutyStatus = async (req, res) => {
  try {
    const techId = req.user.user_id || req.user.id;
    const nextDuty = req.body.duty_status === 'Off Duty' ? 'Off Duty' : 'On Duty';

    if (nextDuty === 'Off Duty') {
      const [inProgress] = await pool.query(
        "SELECT request_id FROM repair_requests WHERE technician_id = ? AND status = 'In Progress'",
        [techId]
      );
      if (inProgress.length > 0) {
        return res.status(409).json({
          message: 'Finish your active In-Progress repair before going Off Duty.',
        });
      }
    }

    await pool.query('UPDATE users SET duty_status = ? WHERE user_id = ?', [
      nextDuty,
      techId,
    ]);

    res.json({
      message: nextDuty === 'On Duty' ? 'You are now On Duty.' : 'You are now Off Duty.',
      duty_status: nextDuty,
    });
  } catch (err) {
    console.error('Toggle technician duty status error:', err);
    res.status(500).json({ message: 'Failed to update duty status.' });
  }
};

// @desc    Technician starts on-site visit (Scheduled -> In Progress)
// @route   PUT /api/technician/jobs/:id/start
// @access  Private (Technician)
const startJob = async (req, res) => {
  try {
    const techId = req.user.user_id || req.user.id;
    const [[ticket]] = await pool.query(
      `SELECT request_id, customer_id, appliance_type, status,
              DATE_FORMAT(scheduled_date, '%Y-%m-%d') AS sched_date
       FROM repair_requests
       WHERE request_id = ? AND technician_id = ?`,
      [req.params.id, techId]
    );

    if (!ticket) {
      return res.status(404).json({ message: 'Assigned job not found.' });
    }

    const todayLocal = getManilaTodayStr();
    if (ticket.sched_date && ticket.sched_date > todayLocal) {
      return res.status(400).json({
        message: `Cannot start visit before the scheduled date (${ticket.sched_date}).`,
      });
    }

    await pool.query(
      "UPDATE repair_requests SET status = 'In Progress' WHERE request_id = ? AND technician_id = ?",
      [req.params.id, techId]
    );

    await createNotification(
      ticket.customer_id,
      ticket.request_id,
      'Technician On-Site — Repair In Progress',
      `Your technician has arrived and started working on your ${ticket.appliance_type}.`
    );

    await logActivity(
      techId,
      'Repair Started',
      'Repair Requests',
      `Technician started on-site repair for Ticket #${ticket.request_id} (${ticket.appliance_type}).`
    );

    res.json({ message: 'Visit started — status updated to In Progress.' });
  } catch (err) {
    console.error('Start technician job error:', err);
    res.status(500).json({ message: 'Failed to start job.' });
  }
};

// @desc    Technician marks physical work completed & optionally records on-site payment collection
// @route   PUT /api/technician/jobs/:id/complete
// @access  Private (Technician)
const completeJob = async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const techId = req.user.user_id || req.user.id;
    const {
      technician_notes,
      customer_signature,
      payment_collected,
      payment_method,
      payment_reference,
    } = req.body;
    const afterPhotoPath = getUploadedImageUrl(req.file);

    await conn.beginTransaction();

    const [[ticket]] = await conn.query(
      `SELECT r.customer_id, r.appliance_type, r.estimated_cost,
              p.payment_id, p.total_amount, p.amount_paid, p.balance
       FROM repair_requests r
       LEFT JOIN payments p ON p.request_id = r.request_id
       WHERE r.request_id = ? AND r.technician_id = ?`,
      [req.params.id, techId]
    );

    if (!ticket) {
      await conn.rollback();
      return res.status(404).json({ message: 'Assigned job not found.' });
    }

    const totalCost = Number(
      ticket.payment_id ? ticket.total_amount : ticket.estimated_cost || 0
    );
    const alreadyPaid = Number(ticket.amount_paid || 0);
    const balanceDue = Math.max(0, totalCost - alreadyPaid);

    if (balanceDue > 0) {
      const isCollected =
        payment_collected === true ||
        payment_collected === 'true' ||
        payment_collected === '1';

      if (!isCollected) {
        await conn.rollback();
        return res.status(400).json({
          message: `₱${balanceDue.toLocaleString('en-PH', { minimumFractionDigits: 2 })} is still unpaid. Confirm on-site payment collection before completing this job.`,
        });
      }

      const method = (payment_method || 'Cash').trim();
      const noteText = payment_reference?.trim()
        ? `Collected on-site by technician (${method} • Ref: ${payment_reference.trim()})`
        : `Collected on-site by technician (${method})`;

      if (ticket.payment_id) {
        await conn.query(
          `UPDATE payments
           SET total_amount = ?,
               amount_paid = ?,
               payment_method = ?,
               payment_status = 'Paid',
               notes = ?,
               payment_date = CURRENT_TIMESTAMP
           WHERE payment_id = ?`,
          [totalCost, totalCost, method, noteText, ticket.payment_id]
        );
      } else {
        await conn.query(
          `INSERT INTO payments (request_id, customer_id, total_amount, amount_paid, payment_method, payment_status, notes)
           VALUES (?, ?, ?, ?, ?, 'Paid', ?)`,
          [req.params.id, ticket.customer_id, totalCost, totalCost, method, noteText]
        );
      }
    }

    await conn.query(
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

    await conn.commit();

    await createNotification(
      ticket.customer_id,
      req.params.id,
      'Repair Completed (30-Day Warranty Active)',
      `Your ${ticket.appliance_type} repair is Completed! Your 30-day service warranty is now active.`
    );
    sendUserEmail(
      pool,
      ticket.customer_id,
      `AUSE Repair Completed — ${ticket.appliance_type}`,
      `Your ${ticket.appliance_type} repair has been completed! Your 30-day workmanship warranty is now active. You can download your Official Receipt and leave a review in your AUSE Customer Portal.`
    );

    await logActivity(
      techId,
      'Repair Completed',
      'Repair Requests',
      `Technician completed Ticket #${req.params.id} (${ticket.appliance_type}).`
    );

    res.json({ message: 'Job marked as Completed with 30-day warranty.' });
  } catch (err) {
    await conn.rollback();
    console.error('Complete technician job error:', err);
    res.status(500).json({
      message: err.sqlMessage || err.message || 'Failed to complete job.',
    });
  } finally {
    conn.release();
  }
};

// @desc    Technician views completed history, ratings, and Cash vs Digital remittance summary
// @route   GET /api/technician/history
// @access  Private (Technician)
const getMyHistory = async (req, res) => {
  try {
    const techId = req.user.user_id || req.user.id;
    const [jobs] = await pool.query(
      `SELECT r.request_id, r.appliance_type, r.brand_model, r.service_address,
              r.scheduled_date, r.completed_at, r.warranty_expires_at, r.technician_notes,
              r.after_photo, r.estimated_cost,
              u.full_name AS customer_name,
              p.total_amount, p.amount_paid, p.payment_method, p.payment_status, p.notes AS payment_notes,
              rev.rating, rev.comment AS review_comment
       FROM repair_requests r
       JOIN users u ON r.customer_id = u.user_id
       LEFT JOIN payments p ON p.request_id = r.request_id
       LEFT JOIN reviews rev ON rev.request_id = r.request_id
       WHERE r.technician_id = ? AND r.status = 'Completed'
       ORDER BY r.completed_at DESC`,
      [techId]
    );

    const ratedJobs = jobs.filter((j) => Number(j.rating) > 0);
    const avgRating =
      ratedJobs.length > 0
        ? (
            ratedJobs.reduce((sum, j) => sum + Number(j.rating), 0) / ratedJobs.length
          ).toFixed(1)
        : null;

    let totalCollected = 0;
    let cashCollected = 0;
    let digitalCollected = 0;

    jobs.forEach((j) => {
      const paid = Number(j.amount_paid || 0);
      totalCollected += paid;
      if ((j.payment_method || '').toLowerCase() === 'cash') {
        cashCollected += paid;
      } else {
        digitalCollected += paid;
      }
    });

    res.json({
      stats: {
        completed_count: jobs.length,
        avg_rating: avgRating,
        review_count: ratedJobs.length,
        total_collected: totalCollected,
        cash_collected: cashCollected,
        digital_collected: digitalCollected,
      },
      jobs,
    });
  } catch (err) {
    console.error('Get technician history error:', err);
    res.status(500).json({ message: 'Failed to load service history.' });
  }
};

// @desc    Admin views a specific technician's active & completed repairs
// @route   GET /api/admin/technicians/:id/jobs
// @access  Private (Admin)
const getTechnicianJobs = async (req, res) => {
  try {
    const techId = req.params.id;
    const [[tech]] = await pool.query(
      "SELECT user_id, full_name, specialty, is_available, duty_status FROM users WHERE user_id = ? AND role = 'technician'",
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

// @desc    Technician submits on-site inspection / revised itemized quote with required proof photo
// @route   PUT /api/technician/jobs/:id/quote
// @access  Private (Technician)
const submitFieldQuote = async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const techId = req.user.user_id || req.user.id;
    const rawItems =
      typeof req.body.items === 'string'
        ? JSON.parse(req.body.items)
        : req.body.items;
    const { diagnostic_notes } = req.body;

    if (!req.file) {
      return res.status(400).json({
        message: 'Diagnostic proof photo is required before sending a revised on-site quote.',
      });
    }

    if (!Array.isArray(rawItems) || rawItems.length === 0) {
      return res.status(400).json({ message: 'Add at least one labor or part item.' });
    }

    const diagnosticPhotoPath = getUploadedImageUrl(req.file);

    await conn.beginTransaction();

    const [[ticket]] = await conn.query(
      'SELECT request_id, customer_id, appliance_type, status FROM repair_requests WHERE request_id = ? AND technician_id = ?',
      [req.params.id, techId]
    );

    if (!ticket) {
      await conn.rollback();
      return res.status(404).json({ message: 'Assigned job not found.' });
    }
    if (ticket.status === 'Completed') {
      await conn.rollback();
      return res.status(400).json({ message: 'Cannot revise quote on a completed job.' });
    }

    await conn.query('DELETE FROM quotation_items WHERE request_id = ?', [req.params.id]);

    let totalCost = 0;
    for (const item of rawItems) {
      const qty = Math.max(1, Number(item.quantity) || 1);
      const unitPrice = Math.max(0, Number(item.unit_price) || 0);
      const subtotal = qty * unitPrice;
      totalCost += subtotal;

      await conn.query(
        `INSERT INTO quotation_items (request_id, item_type, description, quantity, unit_price)
         VALUES (?, ?, ?, ?, ?)`,
        [
          req.params.id,
          item.item_type === 'Part' ? 'Part' : 'Labor',
          (item.description || 'On-site service item').trim(),
          qty,
          unitPrice,
        ]
      );
    }

    await conn.query(
      `UPDATE repair_requests
       SET estimated_cost = ?,
           status = 'Quoted',
           technician_notes = COALESCE(?, technician_notes),
           diagnostic_photo = ?
       WHERE request_id = ? AND technician_id = ?`,
      [
        totalCost,
        diagnostic_notes?.trim() || null,
        diagnosticPhotoPath,
        req.params.id,
        techId,
      ]
    );

    await conn.query(
      `UPDATE payments
       SET total_amount = ?,
           payment_status = CASE WHEN amount_paid >= ? THEN 'Paid' WHEN amount_paid > 0 THEN 'Partial' ELSE 'Unpaid' END
       WHERE request_id = ?`,
      [totalCost, totalCost, req.params.id]
    );

    await conn.commit();

    await createNotification(
      ticket.customer_id,
      req.params.id,
      'Updated On-Site Repair Quote (With Proof)',
      `Your technician uploaded inspection proof and updated the quote for your ${ticket.appliance_type} to ₱${totalCost.toLocaleString()}. Please review and approve.`
    );

    sendUserEmail(
      pool,
      ticket.customer_id,
      `AUSE Updated Repair Quote — ${ticket.appliance_type}`,
      `Following on-site inspection of your ${ticket.appliance_type}, your technician uploaded diagnostic proof and submitted an updated quotation totaling ₱${totalCost.toLocaleString()}. Please open your AUSE Customer Portal to review the findings and approve the repair.`
    );

    await logActivity(
      techId,
      'On-Site Quote Submitted',
      'Repair Requests',
      `Technician submitted revised on-site quote with proof photo (₱${totalCost.toLocaleString()}) for Ticket #${req.params.id}.`
    );

    res.json({
      message: 'Updated quote and inspection proof sent to customer for approval.',
      estimated_cost: totalCost,
    });
  } catch (err) {
    await conn.rollback();
    console.error('Submit field quote error:', err);
    res.status(500).json({ message: 'Failed to submit on-site quote.' });
  } finally {
    conn.release();
  }
};

module.exports = {
  getAllTechnicians,
  createTechnician,
  updateTechnician,
  toggleTechnicianStatus,
  getTechnicianJobs,
  assignTechnician,
  getMyJobs,
  toggleDutyStatus,
  startJob,
  completeJob,
  getMyHistory,
  submitFieldQuote,
};