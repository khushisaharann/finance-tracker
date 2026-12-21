// Defence against XSS: removes HTML tags from every string in the request body and query.
// Passwords are left untouched so that characters such as "<" remain valid.
const TAG_PATTERN = /<\/?[a-zA-Z!][^>]*>/g;

function cleanValue(value) {
  if (typeof value === 'string') return value.replace(TAG_PATTERN, '').trim();
  if (Array.isArray(value)) return value.map(cleanValue);
  if (value && typeof value === 'object') {
    const result = {};
    for (const [key, val] of Object.entries(value)) {
      result[key] = key === 'password' ? val : cleanValue(val);
    }
    return result;
  }
  return value;
}

function sanitize(req, res, next) {
  if (req.body) req.body = cleanValue(req.body);
  if (req.query) req.query = cleanValue(req.query);
  next();
}

module.exports = sanitize;
