const express = require('express');
const { pool } = require('../db');
const cache = require('../cache');
const { authenticate, authorize } = require('../middleware/auth');
const { transactionLimiter } = require('../middleware/rateLimit');

const router = express.Router();
const TYPES = ['income', 'expense'];

router.use(authenticate, transactionLimiter);

const isAdmin = (req) => req.user.role === 'admin';

function validateTransaction(body) {
  const { type, amount, categoryId, description, date } = body;
  if (!TYPES.includes(type)) return 'type must be income or expense';
  const value = Number(amount);
  if (!Number.isFinite(value) || value <= 0 || value >= 1e10) {
    return 'amount must be a positive number';
  }
  if (!Number.isInteger(Number(categoryId))) return 'categoryId is required';
  if (!date || Number.isNaN(Date.parse(date))) return 'a valid date is required';
  if (description && String(description).length > 255) return 'description is too long';
  return null;
}

// Makes sure the category exists and matches the transaction type (income or expense).
async function checkCategory(categoryId, type) {
  const { rows } = await pool.query('SELECT type FROM categories WHERE id = $1', [categoryId]);
  if (!rows[0]) return 'categoryId does not exist';
  if (rows[0].type !== type) return `category does not match the ${type} type`;
  return null;
}

const TRANSACTION_COLUMNS = `
  t.id,
  t.type,
  t.amount::float8 AS amount,
  t.description,
  to_char(t.date, 'YYYY-MM-DD') AS date,
  t.category_id AS "categoryId",
  c.name AS category,
  t.user_id AS "userId",
  u.email AS owner`;

// GET /api/transactions  (all roles: admin sees every user's data, others see their own)
router.get('/', async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const { search, type, categoryId, from, to } = req.query;

    const conditions = [];
    const params = [];
    if (!isAdmin(req)) {
      params.push(req.user.id);
      conditions.push(`t.user_id = $${params.length}`);
    }
    if (search) {
      params.push(`%${search}%`);
      conditions.push(`t.description ILIKE $${params.length}`);
    }
    if (TYPES.includes(type)) {
      params.push(type);
      conditions.push(`t.type = $${params.length}`);
    }
    if (categoryId && Number.isInteger(Number(categoryId))) {
      params.push(Number(categoryId));
      conditions.push(`t.category_id = $${params.length}`);
    }
    if (from && !Number.isNaN(Date.parse(from))) {
      params.push(from);
      conditions.push(`t.date >= $${params.length}`);
    }
    if (to && !Number.isNaN(Date.parse(to))) {
      params.push(to);
      conditions.push(`t.date <= $${params.length}`);
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const count = await pool.query(
      `SELECT COUNT(*)::int AS total FROM transactions t ${where}`,
      params
    );
    const total = count.rows[0].total;

    const { rows } = await pool.query(
      `SELECT ${TRANSACTION_COLUMNS}
       FROM transactions t
       JOIN categories c ON c.id = t.category_id
       JOIN users u ON u.id = t.user_id
       ${where}
       ORDER BY t.date DESC, t.id DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, (page - 1) * limit]
    );

    return res.json({
      data: rows,
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/transactions/:id  (details; users only see their own unless admin)
router.get('/:id', async (req, res, next) => {
  try {
    const params = [req.params.id];
    let scope = '';
    if (!isAdmin(req)) {
      params.push(req.user.id);
      scope = ` AND t.user_id = $${params.length}`;
    }
    const { rows } = await pool.query(
      `SELECT ${TRANSACTION_COLUMNS}
       FROM transactions t
       JOIN categories c ON c.id = t.category_id
       JOIN users u ON u.id = t.user_id
       WHERE t.id = $1${scope}`,
      params
    );
    if (!rows[0]) return res.status(404).json({ message: 'Transaction not found' });
    return res.json({ transaction: rows[0] });
  } catch (err) {
    return next(err);
  }
});

// POST /api/transactions  (admin, user)
router.post('/', authorize('admin', 'user'), async (req, res, next) => {
  try {
    const error = validateTransaction(req.body) || (await checkCategory(req.body.categoryId, req.body.type));
    if (error) return res.status(400).json({ message: error });

    const { type, amount, categoryId, description = '', date } = req.body;
    const { rows } = await pool.query(
      `INSERT INTO transactions (user_id, category_id, type, amount, description, date)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id`,
      [req.user.id, categoryId, type, Number(amount), description, date]
    );

    await cache.invalidateAnalytics(req.user.id);
    return res.status(201).json({ id: rows[0].id, message: 'Transaction created' });
  } catch (err) {
    return next(err);
  }
});

// PUT /api/transactions/:id  (admin, user)
router.put('/:id', authorize('admin', 'user'), async (req, res, next) => {
  try {
    const error = validateTransaction(req.body) || (await checkCategory(req.body.categoryId, req.body.type));
    if (error) return res.status(400).json({ message: error });

    const { type, amount, categoryId, description = '', date } = req.body;
    const params = [categoryId, type, Number(amount), description, date, req.params.id];
    let scope = '';
    if (!isAdmin(req)) {
      params.push(req.user.id);
      scope = ` AND user_id = $${params.length}`;
    }
    const { rows } = await pool.query(
      `UPDATE transactions
       SET category_id = $1, type = $2, amount = $3, description = $4, date = $5
       WHERE id = $6${scope}
       RETURNING user_id`,
      params
    );
    if (!rows[0]) return res.status(404).json({ message: 'Transaction not found' });

    await cache.invalidateAnalytics(rows[0].user_id);
    return res.json({ message: 'Transaction updated' });
  } catch (err) {
    return next(err);
  }
});

// DELETE /api/transactions/:id  (admin, user)
router.delete('/:id', authorize('admin', 'user'), async (req, res, next) => {
  try {
    const params = [req.params.id];
    let scope = '';
    if (!isAdmin(req)) {
      params.push(req.user.id);
      scope = ` AND user_id = $${params.length}`;
    }
    const { rows } = await pool.query(
      `DELETE FROM transactions WHERE id = $1${scope} RETURNING user_id`,
      params
    );
    if (!rows[0]) return res.status(404).json({ message: 'Transaction not found' });

    await cache.invalidateAnalytics(rows[0].user_id);
    return res.json({ message: 'Transaction deleted' });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
