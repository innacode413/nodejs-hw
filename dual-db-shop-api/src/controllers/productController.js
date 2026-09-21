const { Product, ProductAttribute, User } = require('../models');
const { httpError } = require('../middleware/errorHandler');

// Ensures the product exists and belongs to the authenticated user (Requirement 3).
// Returns the product on success, throws 403/404 otherwise.
async function findOwnedProduct(req) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'invalid product id');

  const product = await Product.findByPk(id);
  if (!product) throw httpError(404, 'product not found');
  if (!req.user || product.owner_id !== req.user.user_id) throw httpError(403, 'only the owner can modify this product');

  return product;
}

// POST /products
// Only an authenticated user may create a product; the creator becomes its owner.
async function createProduct(req, res, next) {
  try {
    const { name, description, price, attributes } = req.body || {};
    if (!name) throw httpError(400, 'name is required');
    if (price === undefined || Number.isNaN(Number(price)) || Number(price) < 0) {
      throw httpError(400, 'price must be a non-negative number');
    }

    const owner = await User.findByPk(req.user.user_id);
    if (!owner) throw httpError(401, 'authenticated user no longer exists');
    const wasAlreadyOwner = owner.is_owner;

    const product = await Product.create({
      name,
      description: description ?? null,
      price: Number(price),
      owner_id: owner.user_id,
    });

    // Optional initial attributes go straight into the unified EAV table.
    let attributeNames = [];
    if (Array.isArray(attributes) && attributes.length > 0) {
      for (const attr of attributes) {
        if (!attr || !attr.attribute_name || attr.attribute_value === undefined) continue;
        await ProductAttribute.create({
          product_id: product.product_id,
          attribute_name: String(attr.attribute_name),
          attribute_value: String(attr.attribute_value),
        });
        attributeNames.push(String(attr.attribute_name));
      }
    }

    // A user becomes an "owner" by listing the first product.
    if (!owner.is_owner) {
      owner.is_owner = true;
      await owner.save();
    }

    res.locals.analytics = { productCreated: { product_id: product.product_id, wasAlreadyOwner, attributeNames } };
    return res.status(201).json({
      product_id: product.product_id,
      name: product.name,
      description: product.description,
      price: product.price,
      owner_id: product.owner_id,
      created_at: product.created_at,
    });
  } catch (err) {
    return next(err);
  }
}

// GET /products
// Public catalogue with simple filtering and pagination.
async function listProducts(req, res, next) {
  try {
    const { Op } = require('sequelize');
    const where = {};

    if (req.query.owner_id) where.owner_id = Number(req.query.owner_id);
    if (req.query.search) where.name = { [Op.like]: `%${req.query.search}%` };
    if (req.query.min_price || req.query.max_price) {
      where.price = {};
      if (req.query.min_price) where.price[Op.gte] = Number(req.query.min_price);
      if (req.query.max_price) where.price[Op.lte] = Number(req.query.max_price);
    }

    const limit = Math.min(Number(req.query.limit) || 20, 100);
    const offset = Number(req.query.offset) || 0;

    const { rows, count } = await Product.findAndCountAll({
      where,
      limit,
      offset,
      order: [['product_id', 'ASC']],
      include: [{ model: User, as: 'owner', attributes: ['user_id', 'email'] }],
    });

    const prices = rows.map((p) => Number(p.price));
    const priceRange = prices.length ? { min: Math.min(...prices), max: Math.max(...prices) } : null;

    res.locals.analytics = { productList: { limit, offset, count: rows.length, totalAvailable: count, priceRange } };
    return res.json({ total: count, limit, offset, items: rows });
  } catch (err) {
    return next(err);
  }
}

// GET /products/:id
// Product details together with its EAV attributes and owner.
async function getProduct(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'invalid product id');

    const product = await Product.findByPk(id, {
      include: [
        { model: User, as: 'owner', attributes: ['user_id', 'email', 'is_owner'] },
        { model: ProductAttribute, as: 'attributes' },
      ],
    });

    if (!product) {
      res.locals.analytics = { productDetail: { found: false } };
      throw httpError(404, 'product not found');
    }

    const attributeNames = product.attributes.map((a) => a.attribute_name);
    res.locals.analytics = {
      productDetail: {
        found: true,
        name: product.name,
        price: Number(product.price),
        ownerId: product.owner_id,
        createdAt: product.created_at,
        attributeNames,
      },
    };

    return res.json(product);
  } catch (err) {
    return next(err);
  }
}

// PUT /products/:id
// Only the owner may edit; the analytics event records which fields actually changed.
async function updateProduct(req, res, next) {
  try {
    const product = await findOwnedProduct(req);
    const { name, description, price } = req.body || {};

    const before = { name: product.name, description: product.description, price: Number(product.price) };
    const changedFields = [];

    if (name !== undefined) { product.name = name; changedFields.push('name'); }
    if (description !== undefined) { product.description = description; changedFields.push('description'); }
    if (price !== undefined) {
      if (Number.isNaN(Number(price)) || Number(price) < 0) throw httpError(400, 'price must be a non-negative number');
      product.price = Number(price);
      changedFields.push('price');
    }

    await product.save();

    const after = { name: product.name, description: product.description, price: Number(product.price) };
    res.locals.analytics = { productUpdated: { isOwner: true, changedFields, before, after } };
    return res.json({ product_id: product.product_id, ...after, owner_id: product.owner_id });
  } catch (err) {
    return next(err);
  }
}

// DELETE /products/:id
// Only the owner may delete; attributes are removed first to respect the FK.
async function deleteProduct(req, res, next) {
  try {
    const product = await findOwnedProduct(req);
    const deleted = { name: product.name, price: Number(product.price), created_at: product.created_at };

    const attributesRemoved = await ProductAttribute.destroy({ where: { product_id: product.product_id } });
    await product.destroy();

    res.locals.analytics = { productDeleted: { isOwner: true, deleted, attributesRemoved } };
    return res.json({ deleted: true, product_id: Number(req.params.id), attributes_removed: attributesRemoved });
  } catch (err) {
    return next(err);
  }
}

// POST /products/:id/attributes
// Adds one row to the unified EAV table; only the product owner may do it.
async function addAttribute(req, res, next) {
  try {
    const product = await findOwnedProduct(req);
    const { attribute_name, attribute_value } = req.body || {};
    if (!attribute_name || attribute_value === undefined) {
      throw httpError(400, 'attribute_name and attribute_value are required');
    }

    const attribute = await ProductAttribute.create({
      product_id: product.product_id,
      attribute_name: String(attribute_name),
      attribute_value: String(attribute_value),
    });

    const totalAfterInsert = await ProductAttribute.count({ where: { product_id: product.product_id } });
    res.locals.analytics = { attributeAdded: { attribute_id: attribute.attribute_id, totalAfterInsert } };

    return res.status(201).json(attribute);
  } catch (err) {
    return next(err);
  }
}

// GET /products/:id/attributes
// Returns all attributes of a product and their grouping by attribute name.
async function listAttributes(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'invalid product id');

    const product = await Product.findByPk(id);
    if (!product) throw httpError(404, 'product not found');

    const attributes = await ProductAttribute.findAll({
      where: { product_id: id },
      order: [['attribute_id', 'ASC']],
    });

    const grouped = {};
    for (const attr of attributes) {
      if (!grouped[attr.attribute_name]) grouped[attr.attribute_name] = [];
      grouped[attr.attribute_name].push(attr.attribute_value);
    }

    res.locals.analytics = { attributesListed: { foundProduct: true, attributes, grouped } };
    return res.json({ product_id: id, count: attributes.length, attributes, grouped_by_name: grouped });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createProduct,
  listProducts,
  getProduct,
  updateProduct,
  deleteProduct,
  addAttribute,
  listAttributes,
};
