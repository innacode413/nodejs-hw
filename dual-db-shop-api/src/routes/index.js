const express = require('express');
const userRoutes = require('./userRoutes');
const productRoutes = require('./productRoutes');

const router = express.Router();

// Mounts every domain router; the analytics middleware is registered globally in app.js.
router.use('/users', userRoutes);
router.use('/products', productRoutes);

module.exports = router;
