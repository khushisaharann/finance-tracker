require('dotenv').config();

const app = require('./app');
const { initDb } = require('./db');
const cache = require('./cache');

const PORT = process.env.PORT || 5000;

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is not set. Copy .env.example to .env and set it.');
  process.exit(1);
}

(async () => {
  await cache.connect();
  await initDb();
  app.listen(PORT, () => console.log(`API running on port ${PORT} (docs at /api-docs)`));
})().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
