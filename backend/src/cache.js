const { createClient } = require('redis');

// Redis is optional: if it is unavailable the API keeps working without caching.
let client = null;
let ready = false;

async function connect() {
  if (!process.env.REDIS_URL) {
    console.warn('REDIS_URL not set, caching disabled');
    return;
  }

  client = createClient({
    url: process.env.REDIS_URL,
    socket: { reconnectStrategy: (retries) => Math.min(retries * 200, 5000) },
  });
  client.on('ready', () => {
    ready = true;
    console.log('Redis connected');
  });
  client.on('end', () => {
    ready = false;
  });
  client.on('error', (err) => console.error('Redis error:', err.message));

  client.connect().catch((err) => console.error('Redis connect failed:', err.message));
}

async function get(key) {
  if (!ready) return null;
  try {
    const value = await client.get(key);
    return value ? JSON.parse(value) : null;
  } catch (err) {
    console.error('Cache get failed:', err.message);
    return null;
  }
}

async function set(key, value, ttlSeconds) {
  if (!ready) return;
  try {
    await client.set(key, JSON.stringify(value), { EX: ttlSeconds });
  } catch (err) {
    console.error('Cache set failed:', err.message);
  }
}

async function del(key) {
  if (!ready) return;
  try {
    await client.del(key);
  } catch (err) {
    console.error('Cache delete failed:', err.message);
  }
}

async function delByPattern(pattern) {
  if (!ready) return;
  try {
    for await (const key of client.scanIterator({ MATCH: pattern, COUNT: 100 })) {
      await client.del(key);
    }
  } catch (err) {
    console.error('Cache pattern delete failed:', err.message);
  }
}

// Called after any transaction change so stale analytics are never served.
async function invalidateAnalytics(userId) {
  await delByPattern('analytics:all:*');
  await delByPattern(`analytics:user:${userId}:*`);
}

module.exports = { connect, get, set, del, delByPattern, invalidateAnalytics };
