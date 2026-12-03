const mysql = require('mysql2/promise');
require('dotenv').config();

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'ause_db',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

const ensureColumn = async (table, column, definition) => {
  const [rows] = await pool.query(
    `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [table, column]
  );
  if (rows.length === 0) {
    await pool.query(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
};

const verifyDatabaseSchema = async () => {
  try {
    await ensureColumn('repair_requests', 'preferred_time', 'VARCHAR(50) NULL');
    await ensureColumn('repair_requests', 'after_photo', 'VARCHAR(255) NULL');
    await ensureColumn('repair_requests', 'customer_signature', 'LONGTEXT NULL');
    await ensureColumn('repair_requests', 'completed_at', 'DATETIME NULL');
    await ensureColumn('repair_requests', 'warranty_expires_at', 'DATETIME NULL');
    await ensureColumn('repair_requests', 'warranty_claim_of', 'INT NULL');
    await ensureColumn('repair_requests', 'reminder_24h_sent', 'TINYINT(1) NOT NULL DEFAULT 0');
    await ensureColumn('users', 'specialty', 'VARCHAR(100) NULL');
    await ensureColumn('users', 'is_available', 'TINYINT(1) NOT NULL DEFAULT 1');
    await ensureColumn('users', 'duty_status', "VARCHAR(20) NOT NULL DEFAULT 'On Duty'");

    await pool.query(`
      CREATE TABLE IF NOT EXISTS reviews (
        review_id INT AUTO_INCREMENT PRIMARY KEY,
        request_id INT NOT NULL UNIQUE,
        customer_id INT NOT NULL,
        rating TINYINT NOT NULL,
        comment TEXT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS customer_appliances (
        appliance_id INT AUTO_INCREMENT PRIMARY KEY,
        customer_id INT NOT NULL,
        appliance_type VARCHAR(100) NOT NULL,
        brand_model VARCHAR(150) NULL,
        serial_number VARCHAR(100) NULL,
        purchase_year VARCHAR(10) NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS email_verifications (
        email VARCHAR(150) PRIMARY KEY,
        code VARCHAR(6) NOT NULL,
        verified TINYINT(1) NOT NULL DEFAULT 0,
        expires_at DATETIME NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    console.log('✅ Database schema verified (ause_db)');
  } catch (err) {
    console.error('⚠️ Database schema check skipped:', err.message);
  }
};

// Test connection and verify schema on startup
(async () => {
  try {
    const connection = await pool.getConnection();
    console.log('✅ Connected to MySQL database (ause_db)');
    connection.release();
    await verifyDatabaseSchema();
  } catch (error) {
    console.error('❌ MySQL connection failed:', error.message);
  }
})();

module.exports = pool;