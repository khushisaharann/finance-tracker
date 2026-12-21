const express = require('express');
const { pool } = require('../db');
const cache = require('../cache');
const { authenticate } = require('../middleware/auth');
const { analyticsLimiter } = require('../middleware/rateLimit');

const router = express.Router();
const ANALYTICS_TTL_SECONDS = 15 * 60;

// GET /api/analytics?year=2026  (all roles; admin sees all users, others see their own)
router.get('/', authenticate, analyticsLimiter, async (req, res, next) => {
  try {
    const parsedYear = parseInt(req.query.year, 10);
    const year = parsedYear >= 2000 && parsedYear <= 2100 ? parsedYear : new Date().getFullYear();
    const isAdmin = req.user.role === 'admin';
    const scopeKey = isAdmin ? 'all' : `user:${req.user.id}`;
    const cacheKey = `analytics:${scopeKey}:${year}`;

    const cached = await cache.get(cacheKey);
    if (cached) return res.json({ ...cached, cached: true });

    const params = [year];
    let scope = '';
    if (!isAdmin) {
      params.push(req.user.id);
      scope = ' AND t.user_id = $2';
    }

    const monthlyResult = await pool.query(
      `SELECT EXTRACT(MONTH FROM t.date)::int AS month, t.type, SUM(t.amount)::float8 AS total
       FROM transactions t
       WHERE EXTRACT(YEAR FROM t.date) = $1${scope}
       GROUP BY 1, 2`,
      params
    );

    const monthly = Array.from({ length: 12 }, (_, i) => ({ month: i + 1, income: 0, expense: 0 }));
    for (const row of monthlyResult.rows) {
      monthly[row.month - 1][row.type] = row.total;
    }

    const categoryResult = await pool.query(
      `SELECT c.name AS category, SUM(t.amount)::float8 AS total
       FROM transactions t
       JOIN categories c ON c.id = t.category_id
       WHERE t.type = 'expense' AND EXTRACT(YEAR FROM t.date) = $1${scope}
       GROUP BY c.name
       ORDER BY total DESC`,
      params
    );

    const payload = { year, monthly, byCategory: categoryResult.rows };
    await cache.set(cacheKey, payload, ANALYTICS_TTL_SECONDS);
    return res.json({ ...payload, cached: false });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
