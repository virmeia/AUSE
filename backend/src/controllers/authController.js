const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const logActivity = require('../utils/activityLogger');
const { sendUserEmail, sendVerificationCodeEmail } = require('../utils/mailer');

const generateToken = (user) => {
  return jwt.sign(
    {
      user_id: user.user_id,
      email: user.email,
      role: user.role,
    },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );
};

const ensureVerificationTable = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS email_verifications (
      email VARCHAR(150) PRIMARY KEY,
      code VARCHAR(6) NOT NULL,
      verified TINYINT(1) NOT NULL DEFAULT 0,
      expires_at DATETIME NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
};

// @desc    Send 6-digit OTP to verify email ownership before registration
// @route   POST /api/auth/send-verification
// @access  Public
const sendVerification = async (req, res) => {
  const email = req.body.email?.trim().toLowerCase();
  const full_name = req.body.full_name?.trim() || '';

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ message: 'Please enter a valid email address.' });
  }

  try {
    await ensureVerificationTable();

    const [existing] = await pool.query(
      'SELECT user_id FROM users WHERE LOWER(TRIM(email)) = ?',
      [email]
    );
    if (existing.length > 0) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const code = String(Math.floor(100000 + Math.random() * 900000));
    await pool.query(
      `INSERT INTO email_verifications (email, code, verified, expires_at)
       VALUES (?, ?, 0, DATE_ADD(NOW(), INTERVAL 10 MINUTE))
       ON DUPLICATE KEY UPDATE
         code = VALUES(code),
         verified = 0,
         expires_at = DATE_ADD(NOW(), INTERVAL 10 MINUTE)`,
      [email, code]
    );

    await sendVerificationCodeEmail({ to: email, fullName: full_name, code });

    res.json({ message: `Verification code sent to ${email}.` });
  } catch (error) {
    console.error('Send Verification Error:', error);
    res.status(500).json({ message: 'Failed to send verification code.' });
  }
};

// @desc    Confirm 6-digit OTP code entered by user
// @route   POST /api/auth/verify-email
// @access  Public
const verifyEmail = async (req, res) => {
  const email = req.body.email?.trim().toLowerCase();
  const code = String(req.body.code || '').trim();

  if (!email || !code) {
    return res.status(400).json({ message: 'Email and 6-digit code are required.' });
  }

  try {
    await ensureVerificationTable();

    const [[record]] = await pool.query(
      'SELECT * FROM email_verifications WHERE email = ?',
      [email]
    );

    if (!record) {
      return res.status(400).json({ message: 'Please request a verification code first.' });
    }
    if (new Date(record.expires_at) < new Date()) {
      return res.status(400).json({ message: 'Code has expired. Please click Resend.' });
    }
    if (record.code !== code) {
      return res.status(400).json({ message: 'Invalid verification code.' });
    }

    await pool.query(
      'UPDATE email_verifications SET verified = 1 WHERE email = ?',
      [email]
    );

    res.json({ message: 'Email verified!' });
  } catch (error) {
    console.error('Verify Email Error:', error);
    res.status(500).json({ message: 'Server error verifying email.' });
  }
};

// @desc    Register a new customer account
// @route   POST /api/auth/register
// @access  Public
const registerUser = async (req, res) => {
  const full_name = req.body.full_name?.trim();
  const email = req.body.email?.trim().toLowerCase();
  const password = req.body.password;
  const phone_number = req.body.phone_number || req.body.phone || null;
  const default_address = req.body.default_address || req.body.address || null;
  const agreed_terms = req.body.agreed_terms;

  if (!full_name || !email || !password) {
    return res.status(400).json({ message: 'Full name, email, and password are required.' });
  }

  if (!agreed_terms) {
    return res.status(400).json({ message: 'You must agree to the Terms & Conditions.' });
  }

  try {
    await ensureVerificationTable();

    const [[verRecord]] = await pool.query(
      'SELECT verified FROM email_verifications WHERE email = ?',
      [email]
    );
    if (!verRecord || Number(verRecord.verified) !== 1) {
      return res.status(400).json({
        message: 'Please verify your email address using the 6-digit code first.',
      });
    }

    const [existing] = await pool.query(
      'SELECT user_id FROM users WHERE LOWER(TRIM(email)) = ?',
      [email]
    );
    if (existing.length > 0) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash(password, salt);

    const [result] = await pool.query(
      `INSERT INTO users (full_name, email, password_hash, phone_number, default_address, role, agreed_terms)
       VALUES (?, ?, ?, ?, ?, 'customer', 1)`,
      [full_name, email, password_hash, phone_number, default_address]
    );

    await pool.query('DELETE FROM email_verifications WHERE email = ?', [email]);

    const newUser = {
      user_id: result.insertId,
      full_name,
      email,
      phone_number: phone_number || '',
      default_address: default_address || '',
      role: 'customer',
    };

    await logActivity(
      newUser.user_id,
      'Account Registered',
      'Authentication',
      `New customer account created for ${full_name} (${email}).`
    );

    res.status(201).json({
      message: 'Registration successful.',
      token: generateToken(newUser),
      user: newUser,
    });
  } catch (error) {
    console.error('Register Error:', error);
    res.status(500).json({ message: 'Server error during registration.' });
  }
};

// @desc    Authenticate user & get token
// @route   POST /api/auth/login
// @access  Public
const loginUser = async (req, res) => {
  const email = req.body.email?.trim().toLowerCase();
  const { password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: 'Please provide both email and password.' });
  }

  try {
    const [rows] = await pool.query(
      'SELECT * FROM users WHERE LOWER(TRIM(email)) = ?',
      [email]
    );
    if (rows.length === 0) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const user = rows[0];

    if (user.role === 'technician' && Number(user.is_available) === 0) {
      return res.status(403).json({
        message: 'Your technician account is currently inactive. Contact the administrator.',
      });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    await logActivity(
      user.user_id,
      'User Login',
      'Authentication',
      `${user.full_name} (${user.role}) signed into the system.`
    );

    res.json({
      message: 'Login successful.',
      token: generateToken(user),
      user: {
        user_id: user.user_id,
        full_name: user.full_name,
        email: user.email,
        phone_number: user.phone_number || '',
        default_address: user.default_address || '',
        role: user.role,
      },
    });
  } catch (error) {
    console.error('Login Error:', error);
    res.status(500).json({ message: 'Server error during login.' });
  }
};

// @desc    Get logged-in user profile
// @route   GET /api/auth/profile
// @access  Private
const getProfile = async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT user_id, full_name, email, phone_number, default_address, role, specialty, created_at FROM users WHERE user_id = ?',
      [req.user.user_id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ message: 'User not found.' });
    }
    res.json(rows[0]);
  } catch (error) {
    console.error('Get Profile Error:', error);
    res.status(500).json({ message: 'Server error fetching profile.' });
  }
};

// @desc    Update logged-in user profile
// @route   PUT /api/auth/profile
// @access  Private
const updateProfile = async (req, res) => {
  const full_name = req.body.full_name?.trim();
  const phone_number = req.body.phone_number?.trim() || null;
  const default_address = req.body.default_address?.trim() || null;

  if (!full_name) {
    return res.status(400).json({ message: 'Full name is required.' });
  }

  try {
    await pool.query(
      'UPDATE users SET full_name = ?, phone_number = ?, default_address = ? WHERE user_id = ?',
      [full_name, phone_number, default_address, req.user.user_id]
    );

    const [updated] = await pool.query(
      'SELECT user_id, full_name, email, phone_number, default_address, role FROM users WHERE user_id = ?',
      [req.user.user_id]
    );

    await logActivity(
      req.user.user_id,
      'Profile Updated',
      'Account',
      `${full_name} updated their account details.`
    );

    res.json({
      message: 'Account details updated successfully.',
      user: updated[0],
    });
  } catch (error) {
    console.error('Update Profile Error:', error);
    res.status(500).json({ message: 'Server error updating profile.' });
  }
};

// @desc    Secured Password Change (Requires Current Password + Complexity Check)
// @route   PUT /api/auth/change-password
// @access  Private
const changePassword = async (req, res) => {
  const { current_password, new_password } = req.body;

  if (!current_password || !new_password) {
    return res.status(400).json({
      message: 'Current password and new password are required.',
    });
  }

  if (current_password === new_password) {
    return res.status(400).json({
      message: 'New password must be different from your current password.',
    });
  }

  const strongRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
  if (!strongRegex.test(new_password)) {
    return res.status(400).json({
      message:
        'New password must be at least 8 characters and include uppercase, lowercase, number, and special character.',
    });
  }

  try {
    const [rows] = await pool.query(
      'SELECT user_id, full_name, email, password_hash FROM users WHERE user_id = ?',
      [req.user.user_id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ message: 'User account not found.' });
    }

    const user = rows[0];
    const isMatch = await bcrypt.compare(current_password, user.password_hash);
    if (!isMatch) {
      return res.status(400).json({ message: 'Current password is incorrect.' });
    }

    const salt = await bcrypt.genSalt(12);
    const newHash = await bcrypt.hash(new_password, salt);

    await pool.query('UPDATE users SET password_hash = ? WHERE user_id = ?', [
      newHash,
      req.user.user_id,
    ]);

    await logActivity(
      req.user.user_id,
      'Password Changed',
      'Security',
      `${user.full_name} changed their account password.`
    );

    sendUserEmail(
      pool,
      req.user.user_id,
      'AUSE Security Alert — Password Changed',
      `Hi ${user.full_name}, your AUSE account password was just updated. If you did not perform this change, please contact support immediately.`
    );

    res.json({ message: 'Password updated successfully.' });
  } catch (error) {
    console.error('Change Password Error:', error);
    res.status(500).json({ message: 'Server error changing password.' });
  }
};

module.exports = {
  sendVerification,
  verifyEmail,
  registerUser,
  loginUser,
  getProfile,
  updateProfile,
  changePassword,
};