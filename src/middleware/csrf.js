const { randomBytes, timingSafeEqual } = require('node:crypto');

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function generateToken() {
  return randomBytes(32).toString('hex');
}

function csrfProtection(req, res, next) {
  if (!req.session) {
    return res.status(500).send('Session unavailable');
  }

  if (!req.session.csrfToken) {
    req.session.csrfToken = generateToken();
  }
  req.csrfToken = req.session.csrfToken;
  res.set('X-CSRF-Token', req.csrfToken);

  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  const submitted = req.get('x-csrf-token') ||
    (typeof req.body?.csrf_token === 'string' ? req.body.csrf_token : '');

  const expected = Buffer.from(req.session.csrfToken);
  const actual = Buffer.from(submitted);
  if (
    actual.length !== expected.length ||
    !timingSafeEqual(actual, expected)
  ) {
    return res.status(403).send('Forbidden');
  }

  next();
}

module.exports = { csrfProtection, generateToken };
