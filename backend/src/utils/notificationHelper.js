const pool = require('../config/db');

/**
 * Insert an in-app notification safely.
 * Pass an active transaction connection (`conn`) if called inside a transaction,
 * otherwise defaults to `pool`.
 */
const createNotification = async (userId, requestId, title, message, executor = pool) => {
  if (!userId || !title || !message) return false;

  const db = executor || pool;
  const sql =
    'INSERT INTO notifications (user_id, request_id, title, message) VALUES (?, ?, ?, ?)';
  const params = [userId, requestId || null, title, message];

  try {
    await db.query(sql, params);
    return true;
  } catch (err) {
    // Retry once via pool if transient lock timeout occurred
    if (err.code === 'ER_LOCK_WAIT_TIMEOUT' || err.errno === 1205) {
      try {
        await new Promise((r) => setTimeout(r, 250));
        await pool.query(sql, params);
        return true;
      } catch (retryErr) {
        console.error('Notification retry insert error:', retryErr.message);
        return false;
      }
    }
    console.error('Notification insert error:', err.message);
    return false;
  }
};

module.exports = { createNotification };