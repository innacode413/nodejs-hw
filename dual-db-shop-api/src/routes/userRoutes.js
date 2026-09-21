const express = require('express');
const requireAuth = require('../middleware/auth');
const ctrl = require('../controllers/userController');

const router = express.Router();

// Public authentication endpoints.
router.post('/register', ctrl.register);
router.post('/login', ctrl.login);

// Public profile view.
router.get('/:id', ctrl.getProfile);

// Personal settings: readable and editable by the owner only.
router.get('/:id/settings', requireAuth, ctrl.getSettings);
router.put('/:id/settings', requireAuth, ctrl.updateSettings);

module.exports = router;
