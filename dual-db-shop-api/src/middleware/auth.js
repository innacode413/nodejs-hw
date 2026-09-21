const { verifyToken } = require('../utils/jwt');

// Requirement 3: creating a product is allowed only to authenticated users.
// Reads "Authorization: Bearer <token>" and puts the decoded user into req.user.
function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Missing or malformed Authorization header' });
  }

  const payload = verifyToken(token);
  if (!payload) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }

  req.user = { user_id: payload.sub, email: payload.email, is_owner: payload.is_owner };
  return next();
}

module.exports = requireAuth;
