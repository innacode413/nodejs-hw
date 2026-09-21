const { DataTypes } = require('sequelize');
const sequelize = require('../config/mysql');

// Per-user settings with a free, not-predefined structure: language, theme, notifications, currency...
// Stored as one JSON document per user (a single row), see the README for why this approach was chosen.
const UserSetting = sequelize.define(
  'UserSetting',
  {
    setting_id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      unique: true,
    },
    settings: {
      type: DataTypes.JSON,
      allowNull: false,
      defaultValue: {},
    },
    updated_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  { tableName: 'user_settings' },
);

module.exports = UserSetting;
