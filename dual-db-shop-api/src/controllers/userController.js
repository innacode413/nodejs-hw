const bcrypt = require('bcrypt');
const { User, Product, UserSetting } = require('../models');
const { signToken } = require('../utils/jwt');
const { httpError } = require('../middleware/errorHandler');

const SALT_ROUNDS = 10;

// POST /users/register
// Creates a user with a bcrypt-hashed password. The plain password never reaches the DB.
async function register(req, res, next) {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) throw httpError(400, 'email and password are required');
    if (String(password).length < 6) throw httpError(400, 'password must be at least 6 characters');

    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = await User.findOne({ where: { email: normalizedEmail } });
    if (existing) throw httpError(409, 'email is already registered');

    const password_hash = await bcrypt.hash(String(password), SALT_ROUNDS);
    const user = await User.create({ email: normalizedEmail, password_hash });

    // Every user starts with a free-form settings document (empty object).
    await UserSetting.create({ user_id: user.user_id, settings: {} });

    res.locals.analytics = { user, settingsCreated: true };
    return res.status(201).json({
      user_id: user.user_id,
      email: user.email,
      is_owner: user.is_owner,
      created_at: user.created_at,
    });
  } catch (err) {
    return next(err);
  }
}

// POST /users/login
// Verifies credentials and returns a JWT token. Every attempt (success or failure) is logged.
async function login(req, res, next) {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      res.locals.analytics = { login: { success: false, reason: 'missing_credentials', tokenIssued: false } };
      throw httpError(400, 'email and password are required');
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const user = await User.findOne({ where: { email: normalizedEmail } });

    if (!user) {
      res.locals.analytics = { login: { success: false, reason: 'user_not_found', tokenIssued: false } };
      throw httpError(401, 'invalid credentials');
    }

    const matches = await bcrypt.compare(String(password), user.password_hash);
    if (!matches) {
      res.locals.analytics = { login: { success: false, reason: 'wrong_password', tokenIssued: false, user_id: user.user_id } };
      throw httpError(401, 'invalid credentials');
    }

    const token = signToken(user);
    res.locals.analytics = { login: { success: true, reason: null, tokenIssued: true, user_id: user.user_id } };

    return res.json({
      token,
      user: { user_id: user.user_id, email: user.email, is_owner: user.is_owner },
    });
  } catch (err) {
    return next(err);
  }
}

// GET /users/:id
// Public profile view; the password hash is never returned.
async function getProfile(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'invalid user id');

    const user = await User.findByPk(id);
    if (!user) {
      res.locals.analytics = { profileView: { found: false } };
      throw httpError(404, 'user not found');
    }

    const productsCount = await Product.count({ where: { owner_id: id } });
    const memberSinceDays = Math.floor((Date.now() - new Date(user.created_at)) / 864e5);

    res.locals.analytics = {
      profileView: {
        found: true,
        email: user.email,
        isOwner: user.is_owner,
        productsCount,
        memberSinceDays,
      },
    };

    return res.json({
      user_id: user.user_id,
      email: user.email,
      is_owner: user.is_owner,
      created_at: user.created_at,
      products_count: productsCount,
    });
  } catch (err) {
    return next(err);
  }
}

// GET /users/:id/settings
// Settings are visible only to their owner (settings may contain private preferences).
async function getSettings(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!req.user || req.user.user_id !== id) throw httpError(403, 'you can only read your own settings');

    const row = await UserSetting.findOne({ where: { user_id: id } });
    const settings = row ? row.settings : {};

    res.locals.analytics = { settingsRead: { keys: Object.keys(settings) } };
    return res.json({ user_id: id, settings });
  } catch (err) {
    return next(err);
  }
}

// PUT /users/:id/settings
// Shallow-merges the incoming object into the stored settings document,
// which is how an arbitrary, not-predefined structure is supported.
async function updateSettings(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!req.user || req.user.user_id !== id) throw httpError(403, 'you can only edit your own settings');

    const patch = req.body || {};
    if (typeof patch !== 'object' || Array.isArray(patch)) throw httpError(400, 'settings must be a JSON object');

    const [row] = await UserSetting.findOrCreate({ where: { user_id: id }, defaults: { settings: {} } });
    const merged = { ...(row.settings || {}), ...patch };
    row.settings = merged;
    row.updated_at = new Date();
    await row.save();

    res.locals.analytics = { settingsUpdated: { keys: Object.keys(merged) } };
    return res.json({ user_id: id, settings: merged });
  } catch (err) {
    return next(err);
  }
}

module.exports = { register, login, getProfile, getSettings, updateSettings };
