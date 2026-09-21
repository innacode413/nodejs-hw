const express = require('express');
const requireAuth = require('../middleware/auth');
const ctrl = require('../controllers/productController');

const router = express.Router();

// Public catalogue endpoints.
router.get('/', ctrl.listProducts);
router.get('/:id', ctrl.getProduct);

// Creating a product requires a valid JWT (Requirement 3).
router.post('/', requireAuth, ctrl.createProduct);

// Editing and deleting are additionally restricted to the product owner inside the controller.
router.put('/:id', requireAuth, ctrl.updateProduct);
router.delete('/:id', requireAuth, ctrl.deleteProduct);

// Unified EAV attributes of a product.
router.get('/:id/attributes', ctrl.listAttributes);
router.post('/:id/attributes', requireAuth, ctrl.addAttribute);

module.exports = router;
