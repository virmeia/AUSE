const pool = require('../config/db');

const DEFAULT_CATEGORIES = [
  'Refrigerator',
  'Air Conditioner',
  'Washing Machine',
  'Microwave Oven',
  'Electric Fan',
  'Other Home Appliance',
];

const ensureTableAndSeed = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS service_categories (
      category_id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(120) NOT NULL UNIQUE,
      is_available TINYINT(1) NOT NULL DEFAULT 1,
      display_order INT NOT NULL DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Auto-add display_order column if table already existed without it
  const [cols] = await pool.query(
    `SHOW COLUMNS FROM service_categories LIKE 'display_order'`
  );
  if (cols.length === 0) {
    await pool.query(
      'ALTER TABLE service_categories ADD COLUMN display_order INT NOT NULL DEFAULT 0 AFTER is_available'
    );
    await pool.query(
      'UPDATE service_categories SET display_order = category_id WHERE display_order = 0'
    );
  }

  const [[{ cnt }]] = await pool.query('SELECT COUNT(*) AS cnt FROM service_categories');
  if (cnt === 0) {
    for (let i = 0; i < DEFAULT_CATEGORIES.length; i += 1) {
      await pool.query(
        'INSERT IGNORE INTO service_categories (name, is_available, display_order) VALUES (?, 1, ?)',
        [DEFAULT_CATEGORIES[i], i + 1]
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
        ? 'SELECT * FROM service_categories ORDER BY display_order ASC, category_id ASC'
        : 'SELECT * FROM service_categories WHERE is_available = 1 ORDER BY display_order ASC, category_id ASC'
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

    const [[{ maxOrder }]] = await pool.query(
      'SELECT COALESCE(MAX(display_order), 0) AS maxOrder FROM service_categories'
    );

    await pool.query(
      'INSERT INTO service_categories (name, is_available, display_order) VALUES (?, 1, ?)',
      [name, Number(maxOrder || 0) + 1]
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

const syncServiceCategories = async (req, res) => {
  try {
    await ensureTableAndSeed();
    const items = Array.isArray(req.body.categories) ? req.body.categories : [];
    if (items.length === 0) {
      return res.status(400).json({ message: 'At least one appliance type is required.' });
    }

    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      const name = String(item.name || '').trim();
      if (!name) continue;

      const isAvailable = item.is_available ? 1 : 0;
      const displayOrder = i + 1;

      if (item.isNew) {
        await pool.query(
          `INSERT INTO service_categories (name, is_available, display_order)
           VALUES (?, ?, ?)
           ON DUPLICATE KEY UPDATE is_available = VALUES(is_available), display_order = VALUES(display_order)`,
          [name, isAvailable, displayOrder]
        );
      } else {
        await pool.query(
          'UPDATE service_categories SET is_available = ?, display_order = ? WHERE category_id = ?',
          [isAvailable, displayOrder, item.category_id]
        );
      }
    }

    res.json({ message: 'Appliance types saved.' });
  } catch (err) {
    console.error('Sync service categories error:', err);
    res.status(500).json({ message: 'Failed to save appliance types.' });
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
  syncServiceCategories,
  deleteServiceCategory,
};