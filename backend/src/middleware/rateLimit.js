const rateLimit = require('express-rate-limit');

const build = (max, windowMs, message) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message },
  });

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

module.exports = {
  authLimiter: build(5, 15 * MINUTE, 'Too many login attempts, try again after 15 minutes'),
  transactionLimiter: build(100, HOUR, 'Transaction request limit reached, try again later'),
  analyticsLimiter: build(50, HOUR, 'Analytics request limit reached, try again later'),
};
