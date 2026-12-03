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

const wrapBrandedEmail = ({ title, subtitle, bodyHtml }) => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title}</title>
</head>
<body style="margin:0;padding:0;background-color:#f8fafc;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1e293b;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f8fafc;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#ffffff;border-radius:20px;overflow:hidden;border:1px solid #e2e8f0;box-shadow:0 4px 20px rgba(15,23,42,0.05);">
          <tr>
            <td style="background:linear-gradient(135deg,#2563eb 0%,#06b6d4 100%);padding:30px 32px 26px;color:#ffffff;">
              <p style="margin:0 0 6px;font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#cffafe;">
                AUSE • Appliance Utility Service &amp; Engagement
              </p>
              <h1 style="margin:0;font-size:22px;font-weight:800;line-height:1.25;color:#ffffff;">
                ${title}
              </h1>
              ${
                subtitle
                  ? `<p style="margin:8px 0 0;font-size:13px;line-height:1.5;color:#e0f2fe;">${subtitle}</p>`
                  : ''
              }
            </td>
          </tr>
          <tr>
            <td style="padding:28px 32px;font-size:14px;line-height:1.65;color:#334155;">
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:18px 32px;background-color:#f8fafc;border-top:1px solid #f1f5f9;font-size:11px;line-height:1.5;color:#64748b;text-align:center;">
              <strong style="color:#0f172a;">AUSE Home Appliance Services Corp.</strong><br />
              Grace Park, Caloocan City, Metro Manila • support@ause-repair.ph
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`;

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

const sendVerificationCodeEmail = async ({ to, fullName, code }) => {
  const html = wrapBrandedEmail({
    title: 'Verify Your Email Address',
    subtitle: 'Confirm your email to complete your AUSE customer registration.',
    bodyHtml: `
      <p style="margin:0 0 14px;">Hi <strong style="color:#0f172a;">${fullName || 'there'}</strong>,</p>
      <p style="margin:0 0 20px;">
        Enter the 6-digit verification code below on the registration page to confirm that this email address belongs to you:
      </p>
      <div style="margin:0 0 22px;padding:18px;border-radius:16px;background:linear-gradient(135deg,#eff6ff 0%,#ecfeff 100%);border:1px solid #bae6fd;text-align:center;">
        <span style="display:inline-block;font-size:32px;font-weight:900;letter-spacing:0.28em;color:#1d4ed8;font-family:monospace;">
          ${code}
        </span>
      </div>
      <p style="margin:0;font-size:12px;color:#64748b;">
        This code expires in <strong>10 minutes</strong>. If you did not request an AUSE account, you can safely ignore this message.
      </p>
    `,
  });

  const sent = await sendEmail({
    to,
    subject: `${code} is your AUSE verification code`,
    text: `Hi ${fullName || 'there'}, your AUSE email verification code is ${code}. It expires in 10 minutes.`,
    html,
  });

  if (!sent) {
    console.log(`🔑 [DEV OTP] Verification code for ${to}: ${code}`);
  }
  return sent;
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
      html: wrapBrandedEmail({
        title: subject,
        subtitle: 'Service & Account Update',
        bodyHtml: `
          <p style="margin:0 0 14px;">Hi <strong style="color:#0f172a;">${user.full_name || 'Customer'}</strong>,</p>
          <p style="margin:0;">${message}</p>
        `,
      }),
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

  const html = wrapBrandedEmail({
    title: 'Official Service Receipt',
    subtitle: `${orNumber} • Ticket #${receiptData.request_id}`,
    bodyHtml: `
      <p style="margin:0 0 12px;">Hi <strong style="color:#0f172a;">${receiptData.customer_name || 'Valued Customer'}</strong>,</p>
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
    `,
  });

  return sendEmail({
    to: receiptData.customer_email,
    subject: `AUSE Official Receipt ${orNumber} — Ticket #${receiptData.request_id} (${receiptData.payment_status})`,
    text: `Hi ${receiptData.customer_name}, your payment of ${formatPHP(amountPaid)} for Ticket #${receiptData.request_id} (${receiptData.appliance_type}) is recorded as ${receiptData.payment_status}. Remaining Balance: ${formatPHP(balance)}.`,
    html,
  });
};

module.exports = {
  sendEmail,
  sendVerificationCodeEmail,
  sendUserEmail,
  sendUserEmailAsync,
  sendReceiptEmail,
};