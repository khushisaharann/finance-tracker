// Creates the demo accounts (admin, user, read-only) and sample transactions.
// Run with: npm run seed
require('dotenv').config();

const bcrypt = require('bcryptjs');
const { pool, initDb } = require('./db');

const DEMO_USERS = [
  { name: 'Demo Admin', email: 'admin@demo.com', password: 'Admin@123', role: 'admin' },
  { name: 'Demo User', email: 'user@demo.com', password: 'User@123', role: 'user' },
  { name: 'Demo Read Only', email: 'readonly@demo.com', password: 'ReadOnly@123', role: 'read-only' },
];

// Sample data for the "user" demo account: a few entries per month in the current year.
const SAMPLE_TEMPLATES = [
  { type: 'income', category: 'Salary', amount: 52000, description: 'Monthly salary', day: 1 },
  { type: 'expense', category: 'Bills', amount: 1800, description: 'Rent', day: 3 },
  { type: 'expense', category: 'Food', amount: 350, description: 'Groceries', day: 9 },
  { type: 'expense', category: 'Transport', amount: 120, description: 'Metro card top-up', day: 12 },
  { type: 'expense', category: 'Entertainment', amount: 260, description: 'Movie and dinner', day: 19 },
  { type: 'expense', category: 'Health', amount: 90, description: 'Pharmacy', day: 24 },
];

async function seedUsers() {
  for (const demo of DEMO_USERS) {
    const hash = await bcrypt.hash(demo.password, 10);
    await pool.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (email) DO UPDATE SET role = EXCLUDED.role`,
      [demo.name, demo.email, hash, demo.role]
    );
  }
}

async function seedTransactions() {
  const { rows: userRows } = await pool.query('SELECT id FROM users WHERE email = $1', ['user@demo.com']);
  const { rows: countRows } = await pool.query(
    'SELECT COUNT(*)::int AS count FROM transactions WHERE user_id = $1',
    [userRows[0].id]
  );
  if (countRows[0].count > 0) return; // do not duplicate sample data on re-runs

  const { rows: categoryRows } = await pool.query('SELECT id, name FROM categories');
  const categoryId = Object.fromEntries(categoryRows.map((c) => [c.name, c.id]));
  const year = new Date().getFullYear();
  const lastMonth = new Date().getMonth(); // seed months before the current one

  for (let month = 0; month < lastMonth; month += 1) {
    for (const t of SAMPLE_TEMPLATES) {
      const date = `${year}-${String(month + 1).padStart(2, '0')}-${String(t.day).padStart(2, '0')}`;
      await pool.query(
        `INSERT INTO transactions (user_id, category_id, type, amount, description, date)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [userRows[0].id, categoryId[t.category], t.type, t.amount, t.description, date]
      );
    }
  }
}

(async () => {
  await initDb();
  await seedUsers();
  await seedTransactions();
  console.log('Seed complete. Demo accounts:');
  DEMO_USERS.forEach((u) => console.log(`  ${u.role.padEnd(10)} ${u.email} / ${u.password}`));
  await pool.end();
})().catch(async (err) => {
  console.error('Seed failed:', err);
  await pool.end();
  process.exit(1);
});
