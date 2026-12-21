const express = require('express');
const { pool } = require('../db');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();
const ROLES = ['admin', 'user', 'read-only'];

router.use(authenticate, authorize('admin'));

// GET /api/users  (admin only)
router.get('/', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      'SELECT id, name, email, role, created_at AS "createdAt" FROM users ORDER BY id'
    );
    return res.json({ data: rows });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/users/:id/role  (admin only)
router.patch('/:id/role', async (req, res, next) => {
  try {
    const { role } = req.body;
    if (!ROLES.includes(role)) {
      return res.status(400).json({ message: 'role must be admin, user or read-only' });
    }
    if (String(req.user.id) === String(req.params.id) && role !== 'admin') {
      return res.status(400).json({ message: 'You cannot remove your own admin role' });
    }

    const { rows } = await pool.query(
      'UPDATE users SET role = $1 WHERE id = $2 RETURNING id, name, email, role',
      [role, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ message: 'User not found' });
    return res.json({ user: rows[0], message: 'Role updated; the user must log in again to receive it' });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
