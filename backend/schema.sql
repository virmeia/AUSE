-- AUSE Home Appliance Services — MySQL Schema (ause_db)
-- Note: Backend also verifies/creates these tables on startup (backend/src/config/db.js).

CREATE TABLE IF NOT EXISTS users (
  user_id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(150) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  phone_number VARCHAR(30) NULL,
  default_address TEXT NULL,
  role VARCHAR(30) NOT NULL DEFAULT 'customer',
  agreed_terms TINYINT(1) NOT NULL DEFAULT 0,
  specialty VARCHAR(100) NULL,
  is_available TINYINT(1) NOT NULL DEFAULT 1,
  duty_status VARCHAR(20) NOT NULL DEFAULT 'On Duty',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS repair_requests (
  request_id INT AUTO_INCREMENT PRIMARY KEY,
  customer_id INT NOT NULL,
  technician_id INT NULL,
  appliance_type VARCHAR(120) NOT NULL,
  brand_model VARCHAR(150) NULL,
  problem_description TEXT NOT NULL,
  appliance_image VARCHAR(500) NULL,
  service_address TEXT NOT NULL,
  preferred_date DATE NULL,
  preferred_time VARCHAR(50) NULL,
  scheduled_date DATE NULL,
  scheduled_time VARCHAR(50) NULL,
  status VARCHAR(40) NOT NULL DEFAULT 'Pending',
  diagnosis_notes TEXT NULL,
  recommended_service TEXT NULL,
  estimated_cost DECIMAL(10, 2) NULL DEFAULT 0.00,
  diagnostic_fee DECIMAL(10, 2) NULL DEFAULT 0.00,
  admin_remarks TEXT NULL,
  technician_notes TEXT NULL,
  diagnostic_photo VARCHAR(500) NULL,
  after_photo VARCHAR(500) NULL,
  customer_signature LONGTEXT NULL,
  completed_at DATETIME NULL,
  warranty_expires_at DATETIME NULL,
  warranty_claim_of INT NULL,
  reminder_24h_sent TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS quotation_items (
  item_id INT AUTO_INCREMENT PRIMARY KEY,
  request_id INT NOT NULL,
  item_type VARCHAR(50) NOT NULL DEFAULT 'Part',
  description VARCHAR(255) NOT NULL,
  quantity INT NOT NULL DEFAULT 1,
  unit_price DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  subtotal DECIMAL(10, 2) GENERATED ALWAYS AS (quantity * unit_price) STORED,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS payments (
  payment_id INT AUTO_INCREMENT PRIMARY KEY,
  request_id INT NOT NULL UNIQUE,
  customer_id INT NOT NULL,
  total_amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  amount_paid DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  balance DECIMAL(10, 2) GENERATED ALWAYS AS (GREATEST(0, total_amount - amount_paid)) STORED,
  payment_method VARCHAR(50) NULL DEFAULT 'Cash',
  payment_status VARCHAR(30) NOT NULL DEFAULT 'Unpaid',
  notes TEXT NULL,
  payment_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS notifications (
  notification_id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  request_id INT NULL,
  title VARCHAR(150) NOT NULL,
  message TEXT NOT NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS inquiries (
  inquiry_id INT AUTO_INCREMENT PRIMARY KEY,
  sender_name VARCHAR(150) NOT NULL,
  sender_email VARCHAR(150) NOT NULL,
  subject VARCHAR(200) NULL,
  category VARCHAR(30) NOT NULL DEFAULT 'Inquiry',
  rating TINYINT NULL,
  message TEXT NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'New',
  admin_reply TEXT NULL,
  is_published TINYINT(1) NOT NULL DEFAULT 0,
  replied_at DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS activity_logs (
  log_id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NULL,
  action VARCHAR(120) NOT NULL,
  module VARCHAR(80) NOT NULL,
  details TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS reviews (
  review_id INT AUTO_INCREMENT PRIMARY KEY,
  request_id INT NOT NULL UNIQUE,
  customer_id INT NOT NULL,
  rating TINYINT NOT NULL,
  comment TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS customer_appliances (
  appliance_id INT AUTO_INCREMENT PRIMARY KEY,
  customer_id INT NOT NULL,
  appliance_type VARCHAR(100) NOT NULL,
  brand_model VARCHAR(150) NULL,
  serial_number VARCHAR(100) NULL,
  purchase_year VARCHAR(10) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS email_verifications (
  email VARCHAR(150) PRIMARY KEY,
  code VARCHAR(6) NOT NULL,
  verified TINYINT(1) NOT NULL DEFAULT 0,
  send_count INT NOT NULL DEFAULT 1,
  last_sent_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  window_start DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at DATETIME NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS service_categories (
  category_id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL UNIQUE,
  is_available TINYINT(1) NOT NULL DEFAULT 1,
  display_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
