require('dotenv').config();
const jwt = require('jsonwebtoken');

const SECRET = process.env.JWT_SECRET || 'dev_secret_change_me';
const EXPIRES_IN = process.env.JWT_EXPIRES_IN || '1h';

// Creates a signed JWT for an authenticated user.
function signToken(user) {
  return jwt.sign(
    { sub: user.user_id, email: user.email, is_owner: user.is_owner },
    SECRET,
    { expiresIn: EXPIRES_IN },
  );
}

// Verifies a JWT and returns its payload, or null when the token is invalid/expired.
function verifyToken(token) {
  try {
    return jwt.verify(token, SECRET);
  } catch (err) {
    return null;
  }
}

module.exports = { signToken, verifyToken };
