const pool = require('../config/db');
const logActivity = require('../utils/activityLogger');
const { sendUserEmailAsync } = require('../utils/mailer');
const { streamReceiptPdf } = require('../utils/receiptPdf');
const { createNotification } = require('../utils/notificationHelper');
const { getUploadedImageUrl } = require('../middleware/uploadMiddleware');

const RESCHEDULE_CUTOFF_HOURS = 12;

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

// Helper: Compute exact Date object for the start of a scheduled visit (Asia/Manila +08:00)
const getVisitStartDateTime = (scheduledDate, scheduledTime) => {
  if (!scheduledDate) return null;
  const dateStr =
    scheduledDate instanceof Date
      ? scheduledDate.toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' })
      : String(scheduledDate).slice(0, 10);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;

  const range = parseTimeRange(scheduledTime);
  const startMins = range ? range[0] : 8 * 60;
  const hours = String(Math.floor(startMins / 60)).padStart(2, '0');
  const mins = String(startMins % 60).padStart(2, '0');
  return new Date(`${dateStr}T${hours}:${mins}:00+08:00`);
};

// Helper: Check if a scheduled date + arrival window has already passed (Asia/Manila)
const isPastTimeSlot = (scheduledDate, scheduledTime) => {
  if (!scheduledDate || !scheduledTime) return false;

  const nowManila = new Date(
    new Date().toLocaleString('en-US', { timeZone: 'Asia/Manila' })
  );
  const todayStr = [
    nowManila.getFullYear(),
    String(nowManila.getMonth() + 1).padStart(2, '0'),
    String(nowManila.getDate()).padStart(2, '0'),
  ].join('-');

  const dateStr =
    scheduledDate instanceof Date
      ? scheduledDate.toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' })
      : String(scheduledDate).slice(0, 10);

  if (dateStr < todayStr) return true;
  if (dateStr > todayStr) return false;

  const range = parseTimeRange(scheduledTime);
  if (!range) return false;

  const currentMinutes = nowManila.getHours() * 60 + nowManila.getMinutes();
  // Lock slot once its start time (or window) has already passed today
  return currentMinutes >= range[0];
};

// Helper: Check & send 24-hour reminder notification for upcoming scheduled visits
const checkAndSend24hReminders = async (customerId) => {
  try {
    const [scheduled] = await pool.query(
      `SELECT request_id, appliance_type, scheduled_date, scheduled_time
       FROM repair_requests
       WHERE customer_id = ? AND status = 'Scheduled' AND COALESCE(reminder_24h_sent, 0) = 0 AND scheduled_date IS NOT NULL`,
      [customerId]
    );

    const now = new Date();
    for (const item of scheduled) {
      const visitStart = getVisitStartDateTime(item.scheduled_date, item.scheduled_time);
      if (!visitStart) continue;

      const hoursUntilVisit = (visitStart.getTime() - now.getTime()) / (1000 * 60 * 60);
      if (hoursUntilVisit > 0 && hoursUntilVisit <= 24) {
        const cutoffTime = new Date(visitStart.getTime() - RESCHEDULE_CUTOFF_HOURS * 60 * 60 * 1000);
        const cutoffFormatted = cutoffTime.toLocaleString('en-PH', {
          month: 'short',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
        });

        await createNotification(
          customerId,
          item.request_id,
          'Upcoming Home-Service Reminder',
          `Reminder: Your ${item.appliance_type} repair is scheduled within 24 hours (${item.scheduled_time || 'scheduled window'}). Need to reschedule? You can still request changes until ${cutoffFormatted} (${RESCHEDULE_CUTOFF_HOURS} hours before arrival).`
        );

        await pool.query(
          'UPDATE repair_requests SET reminder_24h_sent = 1 WHERE request_id = ?',
          [item.request_id]
        );
      }
    }
  } catch (err) {
    console.error('24h reminder check error:', err.message);
  }
};

// @desc    Customer submits a new home appliance repair request
// @route   POST /api/requests
// @access  Private (Customer)
const createRequest = async (req, res) => {
  const {
    appliance_type,
    brand_model,
    problem_description,
    service_address,
    preferred_date,
    preferred_time,
    existing_appliance_image,
  } = req.body;

  if (!appliance_type || !problem_description || !service_address || !preferred_date) {
    return res.status(400).json({
      message: 'Appliance type, problem description, service address, and preferred date are required.',
    });
  }

  const fallbackSavedImage =
    typeof existing_appliance_image === 'string' &&
    /^(https?:\/\/|\/uploads\/)/i.test(existing_appliance_image.trim())
      ? existing_appliance_image.trim()
      : null;

  const appliance_image = getUploadedImageUrl(req.file) || fallbackSavedImage;

  try {
    const [result] = await pool.query(
      `INSERT INTO repair_requests 
       (customer_id, appliance_type, brand_model, problem_description, appliance_image, service_address, preferred_date, preferred_time, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Pending')`,
      [
        req.user.user_id,
        appliance_type,
        brand_model || null,
        problem_description,
        appliance_image,
        service_address,
        preferred_date || null,
        preferred_time || null,
      ]
    );

    await logActivity(
      req.user.user_id,
      'Request Submitted',
      'Repair Requests',
      `Submitted ${appliance_type} repair request (#${result.insertId}).`
    );

    // Notify all Admin accounts of the new request (Admins keep ticket #)
    const [admins] = await pool.query("SELECT user_id FROM users WHERE role = 'admin'");
    for (const admin of admins) {
      await createNotification(
        admin.user_id,
        result.insertId,
        'New Repair Request',
        `A new ${appliance_type} repair request (#${result.insertId}) has been submitted.`
      );
    }

    res.status(201).json({
      message: 'Repair request submitted successfully.',
      request_id: result.insertId,
    });
  } catch (error) {
    console.error('Create Request Error:', error);
    res.status(500).json({ message: 'Server error submitting repair request.' });
  }
};

// @desc    Get all repair requests belonging to the logged-in customer
// @route   GET /api/requests/my-requests
// @access  Private (Customer)
const getMyRequests = async (req, res) => {
  try {
    await checkAndSend24hReminders(req.user.user_id);

    const [rows] = await pool.query(
      `SELECT r.*, p.payment_id, p.total_amount, p.amount_paid, p.balance, p.payment_status,
              t.full_name AS technician_name, t.phone_number AS technician_phone
       FROM repair_requests r
       LEFT JOIN payments p ON r.request_id = p.request_id
       LEFT JOIN users t ON r.technician_id = t.user_id
       WHERE r.customer_id = ?
       ORDER BY r.created_at DESC`,
      [req.user.user_id]
    );
    res.json(rows);
  } catch (error) {
    console.error('Get My Requests Error:', error);
    res.status(500).json({ message: 'Server error fetching your repair requests.' });
  }
};

// @desc    Get all repair requests (Admin queue with customer & technician details)
// @route   GET /api/requests
// @access  Private (Admin)
const getAllRequests = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT r.*, u.full_name AS customer_name, u.email AS customer_email, u.phone_number AS customer_phone,
              t.full_name AS technician_name,
              p.payment_id, p.total_amount, p.amount_paid, p.balance, p.payment_status
       FROM repair_requests r
       JOIN users u ON r.customer_id = u.user_id
       LEFT JOIN users t ON r.technician_id = t.user_id
       LEFT JOIN payments p ON r.request_id = p.request_id
       ORDER BY r.created_at DESC`
    );
    res.json(rows);
  } catch (error) {
    console.error('Get All Requests Error:', error);
    res.status(500).json({ message: 'Server error fetching service requests.' });
  }
};

// @desc    Get single repair request by ID (Owner Customer or Admin)
// @route   GET /api/requests/:id
// @access  Private
const getRequestById = async (req, res) => {
  try {
    if (req.user.role === 'customer') {
      await checkAndSend24hReminders(req.user.user_id);
    }

    const [rows] = await pool.query(
      `SELECT r.*, u.full_name AS customer_name, u.email AS customer_email, u.phone_number AS customer_phone,
              t.full_name AS technician_name,
              p.payment_id, p.total_amount, p.amount_paid, p.balance, p.payment_method, p.payment_status, p.notes AS payment_notes
       FROM repair_requests r
       JOIN users u ON r.customer_id = u.user_id
       LEFT JOIN users t ON r.technician_id = t.user_id
       LEFT JOIN payments p ON r.request_id = p.request_id
       WHERE r.request_id = ?`,
      [req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: 'Repair request not found.' });
    }

    const request = rows[0];

    if (req.user.role === 'customer' && request.customer_id !== req.user.user_id) {
      return res.status(403).json({ message: 'Access denied.' });
    }

    const [quotationItems] = await pool.query(
      'SELECT * FROM quotation_items WHERE request_id = ? ORDER BY item_id ASC',
      [req.params.id]
    );
    request.quotation_items = quotationItems;

    const [reviewRows] = await pool.query(
      'SELECT * FROM reviews WHERE request_id = ? LIMIT 1',
      [req.params.id]
    );
    request.review = reviewRows[0] || null;
    request.reschedule_cutoff_hours = RESCHEDULE_CUTOFF_HOURS;

    res.json(request);
  } catch (error) {
    console.error('Get Request By ID Error:', error);
    res.status(500).json({ message: 'Server error fetching request details.' });
  }
};

// @desc    Admin or assigned Technician updates status (Approved / Rejected / In Progress / Missed / Completed)
// @route   PUT /api/requests/:id/status
// @access  Private (Admin or Assigned Technician)
const updateRequestStatus = async (req, res) => {
  const { status, admin_remarks, remarks } = req.body;
  const note = (remarks || admin_remarks || '').trim();
  const allowedStatuses = ['Approved', 'Rejected', 'In Progress', 'Missed', 'Completed'];

  if (!allowedStatuses.includes(status)) {
    return res.status(400).json({ message: 'Invalid status update.' });
  }

  try {
    const [existing] = await pool.query(
      'SELECT * FROM repair_requests WHERE request_id = ?',
      [req.params.id]
    );
    if (existing.length === 0) {
      return res.status(404).json({ message: 'Repair request not found.' });
    }

    const ticket = existing[0];

    // Role & ownership enforcement
    if (req.user.role === 'technician') {
      if (ticket.technician_id !== req.user.user_id) {
        return res.status(403).json({ message: 'You are not assigned to this repair ticket.' });
      }
      if (status !== 'Missed') {
        return res.status(403).json({ message: 'Technicians can only mark scheduled visits as Missed here.' });
      }
      if (!['Scheduled', 'In Progress'].includes(ticket.status)) {
        return res.status(400).json({ message: 'Only Scheduled or In Progress visits can be marked as Missed.' });
      }
    } else if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied.' });
    }

    // Require reason when marking a visit as Missed
    if (status === 'Missed' && !note) {
      return res.status(400).json({
        message: 'Please provide a reason why the visit was missed.',
      });
    }

    // Lock 'Completed' until full payment is recorded in payments table
    if (status === 'Completed') {
      const [[billing]] = await pool.query(
        `SELECT r.estimated_cost, p.payment_id, p.total_amount, p.amount_paid, p.balance
         FROM repair_requests r
         LEFT JOIN payments p ON p.request_id = r.request_id
         WHERE r.request_id = ?`,
        [req.params.id]
      );

      const balanceDue = billing?.payment_id
        ? Number(billing.balance || 0)
        : Number(billing?.estimated_cost || 0);

      if (!billing?.payment_id || Number(billing.total_amount || 0) <= 0 || balanceDue > 0) {
        return res.status(400).json({
          message: `Cannot mark Ticket #${req.params.id} as Completed while ₱${balanceDue.toLocaleString('en-PH', { minimumFractionDigits: 2 })} remains unpaid. Record full payment first.`,
        });
      }
    }

    const formattedRemark =
      status === 'Missed'
        ? `Missed Visit (${req.user.role}): ${note}`
        : note || null;

    await pool.query(
      `UPDATE repair_requests
       SET status = ?,
           admin_remarks = COALESCE(?, admin_remarks),
           completed_at = CASE WHEN ? = 'Completed' THEN COALESCE(completed_at, NOW()) ELSE completed_at END,
           warranty_expires_at = CASE WHEN ? = 'Completed' THEN COALESCE(warranty_expires_at, DATE_ADD(NOW(), INTERVAL 30 DAY)) ELSE warranty_expires_at END
       WHERE request_id = ?`,
      [status, formattedRemark, status, status, req.params.id]
    );

    if (status === 'Missed') {
      await createNotification(
        ticket.customer_id,
        ticket.request_id,
        'Home-Service Visit Missed',
        `Your scheduled visit for ${ticket.appliance_type} could not push through (${note}). Our admin team will assign a new schedule shortly.`
      );

      sendUserEmailAsync(
        pool,
        ticket.customer_id,
        `AUSE Visit Update — ${ticket.appliance_type}`,
        `Your scheduled technician visit for ${ticket.appliance_type} (Ticket #${ticket.request_id}) was marked as Missed (${note}). Our team will reach out with a new schedule shortly.`
      );

      const [admins] = await pool.query("SELECT user_id FROM users WHERE role = 'admin'");
      for (const admin of admins) {
        await createNotification(
          admin.user_id,
          ticket.request_id,
          'Missed Technician Visit',
          `Ticket #${ticket.request_id} (${ticket.appliance_type}) was marked as Missed (${note}). Please reschedule the visit.`
        );
      }
    } else {
      await createNotification(
        ticket.customer_id,
        ticket.request_id,
        `Repair Request ${status}`,
        `Your ${ticket.appliance_type} repair request is now marked as ${status}.`
      );
    }

    await logActivity(
      req.user.user_id,
      `Status Updated to ${status}`,
      'Repair Requests',
      `Ticket #${req.params.id} (${ticket.appliance_type}) marked as ${status}.${note ? ` Reason: ${note}` : ''}`
    );

    res.json({
      message:
        status === 'Missed'
          ? 'Visit marked as Missed. Admin has been notified to reschedule.'
          : `Request status updated to ${status}.`,
    });
  } catch (error) {
    console.error('Update Status Error:', error);
    res.status(500).json({ message: 'Server error updating request status.' });
  }
};

// @desc    Admin submits appliance diagnosis & repair quotation
// @route   PUT /api/requests/:id/quote
// @access  Private (Admin)
const submitDiagnosisQuote = async (req, res) => {
  const { diagnosis_notes, recommended_service, estimated_cost, admin_remarks } = req.body;

  if (!diagnosis_notes || !recommended_service || estimated_cost === undefined) {
    return res.status(400).json({
      message: 'Diagnosis notes, recommended service, and estimated cost are required.',
    });
  }

  try {
    const [existing] = await pool.query('SELECT * FROM repair_requests WHERE request_id = ?', [
      req.params.id,
    ]);
    if (existing.length === 0) {
      return res.status(404).json({ message: 'Repair request not found.' });
    }

    const ticket = existing[0];

    await pool.query(
      `UPDATE repair_requests 
       SET diagnosis_notes = ?, recommended_service = ?, estimated_cost = ?, status = 'Quoted',
           admin_remarks = COALESCE(?, admin_remarks)
       WHERE request_id = ?`,
      [diagnosis_notes, recommended_service, estimated_cost, admin_remarks || null, req.params.id]
    );

    await createNotification(
      ticket.customer_id,
      ticket.request_id,
      'Repair Quotation Ready',
      `A quotation of ₱${Number(estimated_cost).toLocaleString()} is ready for your ${ticket.appliance_type}. Please review and approve.`
    );
    sendUserEmailAsync(
      pool,
      ticket.customer_id,
      `AUSE Quotation Ready — ${ticket.appliance_type}`,
      `Your repair quotation of ₱${Number(estimated_cost).toLocaleString()} for ${ticket.appliance_type} is ready. Log in to your AUSE Customer Portal to review and approve.`
    );

    res.json({ message: 'Diagnosis and quotation sent to customer.' });
  } catch (error) {
    console.error('Submit Quote Error:', error);
    res.status(500).json({ message: 'Server error saving diagnosis and quotation.' });
  }
};

// @desc    Customer approves or rejects a repair quotation
// @route   PUT /api/requests/:id/quote-response
// @access  Private (Customer)
const respondToQuote = async (req, res) => {
  const decision = req.body.decision || req.body.status;

  if (!['Quote Approved', 'Quote Rejected', 'Cancelled'].includes(decision)) {
    return res.status(400).json({ message: 'Decision must be Quote Approved or Quote Rejected.' });
  }

  try {
    const [existing] = await pool.query('SELECT * FROM repair_requests WHERE request_id = ?', [
      req.params.id,
    ]);
    if (existing.length === 0) {
      return res.status(404).json({ message: 'Repair request not found.' });
    }

    const ticket = existing[0];
    if (ticket.customer_id !== req.user.user_id) {
      return res.status(403).json({ message: 'Access denied.' });
    }

    const hasDiagnosticOnly =
      decision === 'Quote Rejected' && Number(ticket.diagnostic_fee || 0) > 0;

    if (hasDiagnosticOnly) {
      await pool.query(
        'UPDATE repair_requests SET status = ?, estimated_cost = ? WHERE request_id = ?',
        [decision, Number(ticket.diagnostic_fee), req.params.id]
      );
    } else {
      await pool.query('UPDATE repair_requests SET status = ? WHERE request_id = ?', [
        decision,
        req.params.id,
      ]);
    }

    const [admins] = await pool.query("SELECT user_id FROM users WHERE role = 'admin'");
    for (const admin of admins) {
      await createNotification(
        admin.user_id,
        ticket.request_id,
        `Quotation ${decision === 'Quote Approved' ? 'Approved' : 'Rejected'}`,
        hasDiagnosticOnly
          ? `Customer declined the main repair for ${ticket.appliance_type} (#${ticket.request_id}). Diagnostic fee due: ₱${Number(ticket.diagnostic_fee).toLocaleString()}.`
          : `Customer ${decision === 'Quote Approved' ? 'approved' : 'rejected'} the quotation for ${ticket.appliance_type} (#${ticket.request_id}).`
      );
    }

    res.json({ message: `Quotation marked as ${decision}.` });
  } catch (error) {
    console.error('Respond Quote Error:', error);
    res.status(500).json({ message: 'Server error responding to quotation.' });
  }
};

// @desc    Admin schedules a home-service appointment visit
// @route   PUT /api/requests/:id/schedule
// @access  Private (Admin)
const scheduleVisit = async (req, res) => {
  const { scheduled_date, scheduled_time, admin_remarks } = req.body;

  if (!scheduled_date || !scheduled_time) {
    return res.status(400).json({ message: 'Scheduled date and time slot are required.' });
  }

  if (isPastTimeSlot(scheduled_date, scheduled_time)) {
    return res.status(400).json({
      message: 'Selected time slot has already passed for today. Please choose a later slot or future date.',
    });
  }

  try {
    const [existing] = await pool.query('SELECT * FROM repair_requests WHERE request_id = ?', [
      req.params.id,
    ]);
    if (existing.length === 0) {
      return res.status(404).json({ message: 'Repair request not found.' });
    }

    const [conflicts] = await pool.query(
      `SELECT request_id FROM repair_requests 
       WHERE scheduled_date = ? AND scheduled_time = ? AND request_id != ? AND status IN ('Scheduled', 'In Progress')`,
      [scheduled_date, scheduled_time, req.params.id]
    );

    if (conflicts.length > 0) {
      return res.status(400).json({
        message: 'Another home-service visit is already scheduled for that date and time slot.',
      });
    }

    const ticket = existing[0];

    await pool.query(
      `UPDATE repair_requests 
       SET scheduled_date = ?, scheduled_time = ?, status = 'Scheduled',
           reminder_24h_sent = 0,
           admin_remarks = COALESCE(?, admin_remarks)
       WHERE request_id = ?`,
      [scheduled_date, scheduled_time, admin_remarks || null, req.params.id]
    );

    await createNotification(
      ticket.customer_id,
      ticket.request_id,
      'Home-Service Visit Scheduled',
      `Your ${ticket.appliance_type} repair visit is scheduled on ${scheduled_date} (${scheduled_time}).`
    );

    res.json({ message: 'Home-service appointment scheduled successfully.' });
  } catch (error) {
    console.error('Schedule Visit Error:', error);
    res.status(500).json({ message: 'Server error scheduling home-service visit.' });
  }
};

// @desc    Customer requests a reschedule before the 12-hour cutoff
// @route   PUT /api/requests/:id/reschedule
// @access  Private (Customer)
const customerRequestReschedule = async (req, res) => {
  const requestId = req.params.id;
  const { preferred_date, preferred_time, reason } = req.body;

  if (!preferred_date || !preferred_time || !reason || !reason.trim()) {
    return res.status(400).json({
      message: 'New preferred date, time window, and reschedule reason are required.',
    });
  }

  try {
    const [[ticket]] = await pool.query(
      'SELECT * FROM repair_requests WHERE request_id = ?',
      [requestId]
    );

    if (!ticket) {
      return res.status(404).json({ message: 'Repair request not found.' });
    }
    if (ticket.customer_id !== req.user.user_id) {
      return res.status(403).json({ message: 'Access denied.' });
    }
    if (ticket.status !== 'Scheduled') {
      return res.status(400).json({
        message: 'Only scheduled visits can be rescheduled through the portal.',
      });
    }

    // Enforce 12-hour cutoff before scheduled arrival window
    const visitStart = getVisitStartDateTime(ticket.scheduled_date, ticket.scheduled_time);
    if (visitStart) {
      const hoursLeft = (visitStart.getTime() - Date.now()) / (1000 * 60 * 60);
      if (hoursLeft < RESCHEDULE_CUTOFF_HOURS) {
        return res.status(400).json({
          message: `Rescheduling is locked within ${RESCHEDULE_CUTOFF_HOURS} hours of your scheduled visit. Please message our support team for urgent changes.`,
        });
      }
    }

    const cleanReason = reason.trim();
    const remarkNote = `Customer Reschedule Request (${preferred_date} • ${preferred_time}): ${cleanReason}`;

    await pool.query(
      `UPDATE repair_requests
       SET preferred_date = ?,
           preferred_time = ?,
           scheduled_date = NULL,
           scheduled_time = NULL,
           status = 'Quote Approved',
           reminder_24h_sent = 0,
           admin_remarks = ?
       WHERE request_id = ?`,
      [preferred_date, preferred_time, remarkNote, requestId]
    );

    const [admins] = await pool.query("SELECT user_id FROM users WHERE role = 'admin'");
    for (const admin of admins) {
      await createNotification(
        admin.user_id,
        ticket.request_id,
        'Customer Reschedule Request',
        `Customer requested to move ${ticket.appliance_type} (#${ticket.request_id}) to ${preferred_date} (${preferred_time}). Reason: ${cleanReason}`
      );
    }

    if (ticket.technician_id) {
      await createNotification(
        ticket.technician_id,
        ticket.request_id,
        'Visit Pending Reschedule',
        `Customer requested to reschedule Ticket #${ticket.request_id} (${ticket.appliance_type}). Admin will confirm the updated slot.`
      );
    }

    await logActivity(
      req.user.user_id,
      'Reschedule Requested',
      'Repair Requests',
      `Customer requested reschedule for Ticket #${requestId} to ${preferred_date} (${preferred_time}).`
    );

    res.json({
      message: 'Reschedule request submitted! Our team will confirm your updated technician slot shortly.',
    });
  } catch (error) {
    console.error('Customer Reschedule Error:', error);
    res.status(500).json({ message: 'Server error submitting reschedule request.' });
  }
};

// @desc    Soft-cancel a repair request
// @route   PUT /api/requests/:id/cancel
// @access  Private
const cancelRequest = async (req, res) => {
  const requestId = req.params.id;
  const { reason } = req.body;

  try {
    const [rows] = await pool.query(
      'SELECT * FROM repair_requests WHERE request_id = ?',
      [requestId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ message: 'Repair request not found.' });
    }

    const ticket = rows[0];
    const customerCancellableStatuses = ['Pending', 'Approved', 'Quoted', 'Quote Rejected'];

    if (req.user.role !== 'admin') {
      if (ticket.customer_id !== req.user.user_id) {
        return res.status(403).json({ message: 'Not authorized to cancel this request.' });
      }
      if (!customerCancellableStatuses.includes(ticket.status)) {
        return res.status(400).json({
          message: 'Requests can only be cancelled before a quotation is approved and dispatched.',
        });
      }
      if (!reason || !reason.trim()) {
        return res.status(400).json({
          message: 'Please select or provide a reason for cancelling your request.',
        });
      }
    } else if (ticket.status === 'Completed') {
      return res.status(400).json({ message: 'Completed requests cannot be cancelled.' });
    }

    const remarkText = reason && reason.trim()
      ? `Cancelled (${req.user.role}): ${reason.trim()}`
      : `Cancelled by ${req.user.role}`;

    await pool.query(
      `UPDATE repair_requests 
       SET status = 'Cancelled', admin_remarks = ?
       WHERE request_id = ?`,
      [remarkText, requestId]
    );

    // Safely void unpaid payment record without touching generated columns (like balance)
    try {
      await pool.query(
        `UPDATE payments
         SET total_amount = 0, payment_status = 'Cancelled'
         WHERE request_id = ? AND COALESCE(amount_paid, 0) <= 0`,
        [requestId]
      );
    } catch (payErr) {
      console.warn('Payment void notice on cancel:', payErr.message);
    }

    if (req.user.role === 'customer') {
      const [admins] = await pool.query("SELECT user_id FROM users WHERE role = 'admin'");
      for (const admin of admins) {
        await createNotification(
          admin.user_id,
          ticket.request_id,
          'Request Cancelled by Customer',
          `Customer cancelled ${ticket.appliance_type} (#${ticket.request_id}). Reason: ${reason.trim()}`
        );
      }
    }

    await logActivity(
      req.user.user_id,
      'Request Cancelled',
      'Repair Requests',
      `Ticket #${requestId} (${ticket.appliance_type}) was marked as Cancelled. ${remarkText}`
    );

    res.json({ message: 'Repair request has been cancelled.' });
  } catch (error) {
    console.error('Cancel Request Error:', error);
    res.status(500).json({ message: 'Server error cancelling repair request.' });
  }
};

// @desc    Get itemized quotation line items for a repair request
// @route   GET /api/requests/:id/quotation-items
// @access  Private
const getQuotationItems = async (req, res) => {
  try {
    const [[ticket]] = await pool.query(
      'SELECT customer_id FROM repair_requests WHERE request_id = ?',
      [req.params.id]
    );
    if (!ticket) {
      return res.status(404).json({ message: 'Repair request not found.' });
    }
    if (req.user.role === 'customer' && ticket.customer_id !== req.user.user_id) {
      return res.status(403).json({ message: 'Access denied.' });
    }

    const [items] = await pool.query(
      'SELECT * FROM quotation_items WHERE request_id = ? ORDER BY item_id ASC',
      [req.params.id]
    );
    const total = items.reduce((sum, item) => sum + Number(item.subtotal || 0), 0);
    res.json({ items, total });
  } catch (err) {
    console.error('Get quotation items error:', err);
    res.status(500).json({ message: 'Failed to fetch quotation items.' });
  }
};

// @desc    Admin saves itemized quotation & syncs estimated_cost / diagnostic_fee
// @route   PUT /api/requests/:id/quotation-items
// @access  Private (Admin)
const saveQuotationItems = async (req, res) => {
  const conn = await pool.getConnection();
  let committed = false;

  try {
    const { items = [], admin_remarks, admin_notes, status = 'Quoted' } = req.body;
    const requestId = req.params.id;
    const remarks = admin_remarks || admin_notes || null;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'At least one quotation line item is required.' });
    }

    await conn.beginTransaction();
    await conn.query('DELETE FROM quotation_items WHERE request_id = ?', [requestId]);

    let grandTotal = 0;
    let diagnosticTotal = 0;

    for (const item of items) {
      const qty = Math.max(1, Number(item.quantity || 1));
      const price = Math.max(0, Number(item.unit_price || 0));
      const lineTotal = qty * price;
      grandTotal += lineTotal;

      if (item.item_type === 'Diagnostic Fee') {
        diagnosticTotal += lineTotal;
      }

      await conn.query(
        'INSERT INTO quotation_items (request_id, item_type, description, quantity, unit_price) VALUES (?, ?, ?, ?, ?)',
        [requestId, item.item_type || 'Part', item.description.trim(), qty, price]
      );
    }

    await conn.query(
      `UPDATE repair_requests 
       SET estimated_cost = ?, diagnostic_fee = ?, admin_remarks = COALESCE(?, admin_remarks), status = ?
       WHERE request_id = ?`,
      [grandTotal, diagnosticTotal, remarks, status, requestId]
    );

    const [[reqRow]] = await conn.query(
      'SELECT customer_id, appliance_type FROM repair_requests WHERE request_id = ?',
      [requestId]
    );

    await conn.commit();
    committed = true;

    if (reqRow) {
      await createNotification(
        reqRow.customer_id,
        requestId,
        'Itemized Quotation Ready',
        `Your itemized quotation (₱${grandTotal.toLocaleString()}) is ready for your ${reqRow.appliance_type} repair.`
      );
      sendUserEmailAsync(
        pool,
        reqRow.customer_id,
        `AUSE Itemized Quotation Ready — ${reqRow.appliance_type}`,
        `An itemized quotation totaling ₱${grandTotal.toLocaleString()} is ready for your ${reqRow.appliance_type}. Log in to your AUSE Customer Portal to review the breakdown.`
      );
    }

    await logActivity(
      req.user.user_id,
      'Quotation Issued',
      'Repair Requests',
      `Saved itemized quotation totaling ₱${grandTotal.toLocaleString()} for Ticket #${requestId}.`
    );

    res.json({ message: 'Itemized quotation saved.', total: grandTotal });
  } catch (err) {
    if (!committed) {
      await conn.rollback();
    }
    console.error('Save quotation items error:', err);
    res.status(500).json({ message: 'Failed to save itemized quotation.' });
  } finally {
    conn.release();
  }
};

// @desc    Download PDF Official Receipt / Service Invoice
// @route   GET /api/requests/:id/receipt
// @access  Private (Customer owner or Admin)
const downloadReceipt = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT r.*, u.full_name AS customer_name, u.email AS customer_email, u.phone_number AS customer_phone,
              p.payment_id, p.total_amount, p.amount_paid, p.balance, p.payment_method, p.payment_status
       FROM repair_requests r
       JOIN users u ON r.customer_id = u.user_id
       LEFT JOIN payments p ON r.request_id = p.request_id
       WHERE r.request_id = ?`,
      [req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: 'Repair request not found.' });
    }

    const ticket = rows[0];
    if (req.user.role === 'customer' && ticket.customer_id !== req.user.user_id) {
      return res.status(403).json({ message: 'Access denied.' });
    }

    const [items] = await pool.query(
      'SELECT * FROM quotation_items WHERE request_id = ? ORDER BY item_id ASC',
      [req.params.id]
    );

    streamReceiptPdf(res, ticket, items);
  } catch (err) {
    console.error('Download receipt error:', err);
    res.status(500).json({ message: 'Failed to generate PDF receipt.' });
  }
};

// @desc    Customer claims 30-day warranty on a Completed repair request
// @route   POST /api/requests/:id/claim-warranty
// @access  Private (Customer)
const claimWarranty = async (req, res) => {
  try {
    const { reason } = req.body;
    const [[orig]] = await pool.query(
      'SELECT * FROM repair_requests WHERE request_id = ?',
      [req.params.id]
    );

    if (!orig) {
      return res.status(404).json({ message: 'Original repair request not found.' });
    }
    if (orig.customer_id !== req.user.user_id) {
      return res.status(403).json({ message: 'Access denied.' });
    }
    if (orig.status !== 'Completed') {
      return res.status(400).json({ message: 'Warranty can only be claimed on Completed repairs.' });
    }
    if (orig.warranty_expires_at && new Date(orig.warranty_expires_at) < new Date()) {
      return res.status(400).json({ message: 'Your 30-day service warranty has expired.' });
    }

    const description = `[WARRANTY CLAIM for Ticket #${orig.request_id}] ${
      (reason || 'Recurring issue under 30-day workmanship warranty.').trim()
    }`;

    const [result] = await pool.query(
      `INSERT INTO repair_requests
       (customer_id, appliance_type, brand_model, problem_description, service_address, status, warranty_claim_of)
       VALUES (?, ?, ?, ?, ?, 'Pending', ?)`,
      [
        orig.customer_id,
        orig.appliance_type,
        orig.brand_model || null,
        description,
        orig.service_address,
        orig.request_id,
      ]
    );

    const [admins] = await pool.query("SELECT user_id FROM users WHERE role = 'admin'");
    for (const admin of admins) {
      await createNotification(
        admin.user_id,
        result.insertId,
        'Warranty Claim Submitted',
        `Customer claimed 30-day warranty for ${orig.appliance_type} (Original Ticket #${orig.request_id} → New Ticket #${result.insertId}).`
      );
    }

    res.status(201).json({
      message: 'Warranty claim submitted! Our team will prioritize your follow-up visit.',
      request_id: result.insertId,
    });
  } catch (err) {
    console.error('Claim warranty error:', err);
    res.status(500).json({ message: 'Failed to submit warranty claim.' });
  }
};

module.exports = {
  createRequest,
  getMyRequests,
  getAllRequests,
  getRequestById,
  updateRequestStatus,
  submitDiagnosisQuote,
  respondToQuote,
  scheduleVisit,
  customerRequestReschedule,
  cancelRequest,
  getQuotationItems,
  saveQuotationItems,
  downloadReceipt,
  claimWarranty,
};