const { DataTypes } = require('sequelize');
const sequelize = require('../config/mysql');

// Unified EAV table for product attributes: one table serves any attribute of any product type.
// No per-attribute columns and no per-type tables, so a laptop's "ram" and a t-shirt's "size"
// are stored as ordinary rows in the same structure.
const ProductAttribute = sequelize.define(
  'ProductAttribute',
  {
    attribute_id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    product_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    attribute_name: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },
    attribute_value: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
  },
  { tableName: 'product_attributes' },
);

module.exports = ProductAttribute;
