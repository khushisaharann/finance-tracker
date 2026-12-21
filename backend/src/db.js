const { Pool } = require('pg');
const cache = require('./cache');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : false,
});

const schemaSql = `
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'user', 'read-only')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS categories (
  id SERIAL PRIMARY KEY,
  name VARCHAR(50) UNIQUE NOT NULL,
  type VARCHAR(10) NOT NULL CHECK (type IN ('income', 'expense'))
);

CREATE TABLE IF NOT EXISTS transactions (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category_id INTEGER NOT NULL REFERENCES categories(id),
  type VARCHAR(10) NOT NULL CHECK (type IN ('income', 'expense')),
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  description VARCHAR(255) NOT NULL DEFAULT '',
  date DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_transactions_user_date ON transactions (user_id, date);
`;

const defaultCategories = [
  ['Food', 'expense'],
  ['Transport', 'expense'],
  ['Entertainment', 'expense'],
  ['Shopping', 'expense'],
  ['Bills', 'expense'],
  ['Health', 'expense'],
  ['Other', 'expense'],
  ['Salary', 'income'],
  ['Freelance', 'income'],
  ['Investments', 'income'],
];

async function initDb() {
  await pool.query(schemaSql);

  const values = [];
  const placeholders = defaultCategories.map(([name, type], i) => {
    values.push(name, type);
    return `($${i * 2 + 1}, $${i * 2 + 2})`;
  });
  await pool.query(
    `INSERT INTO categories (name, type) VALUES ${placeholders.join(', ')} ON CONFLICT (name) DO NOTHING`,
    values
  );

  await cache.del('categories:all');
}

module.exports = { pool, initDb };
