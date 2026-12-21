const express = require('express');
const { pool } = require('../db');
const cache = require('../cache');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
const CATEGORIES_TTL_SECONDS = 60 * 60;

// GET /api/categories  (all roles, cached for 1 hour)
router.get('/', authenticate, async (req, res, next) => {
  try {
    const cached = await cache.get('categories:all');
    if (cached) return res.json({ data: cached, cached: true });

    const { rows } = await pool.query('SELECT id, name, type FROM categories ORDER BY type, name');
    await cache.set('categories:all', rows, CATEGORIES_TTL_SECONDS);
    return res.json({ data: rows, cached: false });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
