const sequelize = require('../config/mysql');
const User = require('./User');
const Product = require('./Product');
const ProductAttribute = require('./ProductAttribute');
const UserSetting = require('./UserSetting');

// Relations between shop entities.
// User 1---N Product      : one owner can sell many products.
// Product 1---N Attribute : EAV rows are attached to a single product.
// User 1---1 UserSetting  : a user has one free-form settings document.
User.hasMany(Product, { foreignKey: 'owner_id', as: 'products' });
Product.belongsTo(User, { foreignKey: 'owner_id', as: 'owner' });

Product.hasMany(ProductAttribute, { foreignKey: 'product_id', as: 'attributes' });
ProductAttribute.belongsTo(Product, { foreignKey: 'product_id', as: 'product' });

User.hasOne(UserSetting, { foreignKey: 'user_id', as: 'settings' });
UserSetting.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

module.exports = { sequelize, User, Product, ProductAttribute, UserSetting };
