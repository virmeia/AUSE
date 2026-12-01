const pool = require('../config/db');

const DEFAULT_CATEGORIES = [
  'Refrigerator',
  'Air Conditioner',
  'Washing Machine',
  'Microwave / Oven',
  'Electric Fan / Air Cooler',
  'Other Home Appliance',
];

const ensureTableAndSeed = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS service_categories (
      category_id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(120) NOT NULL UNIQUE,
      is_available TINYINT(1) NOT NULL DEFAULT 1,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  const [[{ cnt }]] = await pool.query('SELECT COUNT(*) AS cnt FROM service_categories');
  if (cnt === 0) {
    for (const name of DEFAULT_CATEGORIES) {
      await pool.query(
        'INSERT IGNORE INTO service_categories (name, is_available) VALUES (?, 1)',
        [name]
      );
    }
  }
};

const getServiceCategories = async (req, res) => {
  try {
    await ensureTableAndSeed();
    const includeAll = req.query.all === '1';
    const [rows] = await pool.query(
      includeAll
        ? 'SELECT * FROM service_categories ORDER BY category_id ASC'
        : 'SELECT * FROM service_categories WHERE is_available = 1 ORDER BY category_id ASC'
    );
    res.json(rows);
  } catch (err) {
    console.error('Get service categories error:', err);
    res.status(500).json({ message: 'Failed to load service categories.' });
  }
};

const createServiceCategory = async (req, res) => {
  try {
    await ensureTableAndSeed();
    const name = String(req.body.name || '').trim();
    if (!name) {
      return res.status(400).json({ message: 'Appliance category name is required.' });
    }

    await pool.query(
      'INSERT INTO service_categories (name, is_available) VALUES (?, 1)',
      [name]
    );
    res.status(201).json({ message: `${name} added to service offerings.` });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ message: 'That appliance category already exists.' });
    }
    res.status(500).json({ message: 'Failed to add service category.' });
  }
};

const toggleServiceCategory = async (req, res) => {
  try {
    await ensureTableAndSeed();
    const isAvailable = req.body.is_available ? 1 : 0;
    await pool.query(
      'UPDATE service_categories SET is_available = ? WHERE category_id = ?',
      [isAvailable, req.params.id]
    );
    res.json({ message: 'Service availability updated.' });
  } catch (err) {
    res.status(500).json({ message: 'Failed to update service availability.' });
  }
};

const deleteServiceCategory = async (req, res) => {
  try {
    await ensureTableAndSeed();
    const [[cat]] = await pool.query(
      'SELECT * FROM service_categories WHERE category_id = ?',
      [req.params.id]
    );

    if (!cat) {
      return res.status(404).json({ message: 'Appliance category not found.' });
    }

    const [[{ usedCount }]] = await pool.query(
      'SELECT COUNT(*) AS usedCount FROM repair_requests WHERE appliance_type = ?',
      [cat.name]
    );

    if (usedCount > 0) {
      return res.status(400).json({
        message: `Cannot delete "${cat.name}" because ${usedCount} existing ticket(s) use it. Set it to Hidden instead.`,
      });
    }

    await pool.query('DELETE FROM service_categories WHERE category_id = ?', [
      req.params.id,
    ]);
    res.json({ message: `"${cat.name}" removed from supported appliance types.` });
  } catch (err) {
    console.error('Delete service category error:', err);
    res.status(500).json({ message: 'Failed to remove service category.' });
  }
};

module.exports = {
  getServiceCategories,
  createServiceCategory,
  toggleServiceCategory,
  deleteServiceCategory,
};