const { DataTypes } = require('sequelize');
const sequelize = require('../config/mysql');

// Users of the shop. Passwords are never stored in plain text:
// password_hash keeps the bcrypt digest only.
// is_owner is an explicit capability flag: a user gets it after creating the first product,
// so "who is allowed to sell" is readable from the user row itself (see README for the choice).
const User = sequelize.define(
  'User',
  {
    user_id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    email: {
      type: DataTypes.STRING(255),
      allowNull: false,
      unique: true,
      validate: { isEmail: true },
    },
    password_hash: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    is_owner: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  { tableName: 'users' },
);

module.exports = User;
