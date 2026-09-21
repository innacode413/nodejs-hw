require('dotenv').config();
const { Sequelize } = require('sequelize');

// MySQL connection managed by Sequelize.
// All shop entities (users, products, attributes, settings) live in this relational DB,
// because they have strict structure and real relations between each other.
const sequelize = new Sequelize(
  process.env.MYSQL_DATABASE || 'shop_db',
  process.env.MYSQL_USER || 'root',
  process.env.MYSQL_PASSWORD || '',
  {
    host: process.env.MYSQL_HOST || '127.0.0.1',
    port: Number(process.env.MYSQL_PORT || 3306),
    dialect: 'mysql',
    logging: process.env.SQL_LOG === 'true' ? console.log : false,
    define: {
      // Keep snake_case column names (owner_id, created_at) as required by the task.
      underscored: true,
      timestamps: false,
    },
    pool: { max: 10, min: 0, idle: 10000 },
  },
);

module.exports = sequelize;
