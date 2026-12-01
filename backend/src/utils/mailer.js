// backend/src/utils/mailer.js
const nodemailer = require('nodemailer');

let transporter = null;

const getTransporter = () => {
  if (transporter) return transporter;
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
    return null;
  }

  transporter = nodemailer.createTransport({
    pool: true,
    maxConnections: 3,
    maxMessages: 100,
    host: SMTP_HOST,
    port: Number(SMTP_PORT || 587),
    secure: Number(SMTP_PORT) === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
  return transporter;
};

/**
 * Send a transactional email to a customer or admin.
 * Fails gracefully if SMTP is not configured in .env.
 */
const sendEmail = async ({ to, subject, text, html }) => {
  if (!to) return false;
  const mailer = getTransporter();
  if (!mailer) {
    console.log(`📧 [Email skipped - SMTP not configured] To: ${to} | Subject: ${subject}`);
    return false;
  }

  try {
    await mailer.sendMail({
      from: process.env.SMTP_FROM || `"AUSE Appliance Care" <${process.env.SMTP_USER}>`,
      to,
      subject,
      text,
      html: html || `<p>${text}</p>`,
    });
    return true;
  } catch (err) {
    console.error('📧 Email send error:', err.message);
    return false;
  }
};

const sendUserEmail = async (pool, userId, subject, message) => {
  try {
    const [[user]] = await pool.query(
      'SELECT email, full_name FROM users WHERE user_id = ?',
      [userId]
    );
    if (!user?.email) return false;
    return sendEmail({
      to: user.email,
      subject,
      text: `Hi ${user.full_name || 'Customer'},\n\n${message}\n\n— AUSE Appliance Care`,
      html: `<div style="font-family:sans-serif;color:#0f172a;line-height:1.6">
        <p>Hi <strong>${user.full_name || 'Customer'}</strong>,</p>
        <p>${message}</p>
        <p style="margin-top:20px;color:#64748b;font-size:12px;">AUSE Appliance Care • Metro Manila Home Service</p>
      </div>`,
    });
  } catch (err) {
    console.error('📧 sendUserEmail error:', err.message);
    return false;
  }
};

// Fire-and-forget wrapper so API endpoints respond immediately without waiting for SMTP
const sendUserEmailAsync = (pool, userId, subject, message) => {
  sendUserEmail(pool, userId, subject, message).catch((err) =>
    console.error('📧 Async email error:', err.message)
  );
};

const formatPHP = (val) =>
  `₱${Number(val || 0).toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const sendReceiptEmail = async (receiptData, items = []) => {
  if (!receiptData?.customer_email) return false;

  const orNumber = `OR-${String(receiptData.request_id).padStart(5, '0')}`;
  const totalBill = Number(receiptData.total_amount || receiptData.estimated_cost || 0);
  const amountPaid = Number(receiptData.amount_paid || 0);
  const balance = Math.max(0, totalBill - amountPaid);
  const statusColor =
    receiptData.payment_status === 'Paid'
      ? '#059669'
      : receiptData.payment_status === 'Partial'
        ? '#d97706'
        : '#dc2626';

  const itemRowsHtml =
    items.length > 0
      ? items
          .map(
            (i) => `
            <tr>
              <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">${i.item_type || 'Service'} — ${i.description}</td>
              <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;text-align:center;">${i.quantity || 1}</td>
              <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;text-align:right;">${formatPHP(i.subtotal ?? Number(i.quantity || 1) * Number(i.unit_price || 0))}</td>
            </tr>`
          )
          .join('')
      : `<tr>
          <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">${receiptData.appliance_type} Repair Service</td>
          <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;text-align:center;">1</td>
          <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;text-align:right;">${formatPHP(totalBill)}</td>
        </tr>`;

  const html = `
  <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;color:#0f172a;">
    <div style="background:linear-gradient(135deg,#1d4ed8,#0284c7);padding:24px 28px;color:#ffffff;">
      <div style="font-size:18px;font-weight:800;letter-spacing:0.5px;">AUSE APPLIANCE CARE</div>
      <div style="font-size:12px;color:#bae6fd;margin-top:2px;">Official Service Receipt • ${orNumber}</div>
    </div>
    <div style="padding:24px 28px;">
      <p style="margin:0 0 12px;">Hi <strong>${receiptData.customer_name || 'Valued Customer'}</strong>,</p>
      <p style="margin:0 0 18px;font-size:13px;color:#475569;">
        Thank you for your payment. Below is your official electronic receipt for Ticket <strong>#${receiptData.request_id}</strong> (${receiptData.appliance_type}).
      </p>

      <table style="width:100%;border-collapse:collapse;font-size:12.5px;margin-bottom:18px;">
        <thead>
          <tr style="background:#f8fafc;color:#475569;text-transform:uppercase;font-size:11px;">
            <th style="padding:8px 10px;text-align:left;">Service / Item</th>
            <th style="padding:8px 10px;text-align:center;">Qty</th>
            <th style="padding:8px 10px;text-align:right;">Amount</th>
          </tr>
        </thead>
        <tbody>${itemRowsHtml}</tbody>
      </table>

      <div style="background:#f8fafc;border-radius:12px;padding:14px 16px;font-size:13px;">
        <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
          <span style="color:#64748b;">Total Bill:</span>
          <strong>${formatPHP(totalBill)}</strong>
        </div>
        <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
          <span style="color:#64748b;">Amount Paid (${receiptData.payment_method || 'Cash'}):</span>
          <strong style="color:#059669;">${formatPHP(amountPaid)}</strong>
        </div>
        <div style="display:flex;justify-content:space-between;margin-bottom:8px;">
          <span style="color:#64748b;">Remaining Balance:</span>
          <strong>${formatPHP(balance)}</strong>
        </div>
        <div style="border-top:1px dashed #cbd5e1;padding-top:8px;font-size:12px;">
          Billing Status: <strong style="color:${statusColor};">${receiptData.payment_status}</strong>
        </div>
      </div>

      <p style="margin-top:18px;font-size:11.5px;color:#64748b;line-height:1.5;">
        <strong>30-Day Service Warranty:</strong> Covers labor and replaced parts for the same diagnosed issue upon completion.
      </p>
    </div>
  </div>`;

  return sendEmail({
    to: receiptData.customer_email,
    subject: `AUSE Official Receipt ${orNumber} — Ticket #${receiptData.request_id} (${receiptData.payment_status})`,
    text: `Hi ${receiptData.customer_name}, your payment of ${formatPHP(amountPaid)} for Ticket #${receiptData.request_id} (${receiptData.appliance_type}) is recorded as ${receiptData.payment_status}. Remaining Balance: ${formatPHP(balance)}.`,
    html,
  });
};

module.exports = { sendEmail, sendUserEmail, sendUserEmailAsync, sendReceiptEmail };