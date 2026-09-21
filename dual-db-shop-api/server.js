require('dotenv').config();
const app = require('./src/app');
const { sequelize } = require('./src/models');
const { connectMongo, closeMongo } = require('./src/config/mongo');

const PORT = Number(process.env.PORT || 4000);

// Starts both databases first, then the HTTP server.
async function start() {
  await sequelize.authenticate();
  console.log('[mysql] connected');

  // sync() creates missing tables; it does not drop existing data.
  await sequelize.sync();
  console.log('[mysql] models synchronized');

  await connectMongo();

  const server = app.listen(PORT, () => console.log(`[http] server listening on http://localhost:${PORT}`));

  // Graceful shutdown so in-flight analytics writes are not lost abruptly.
  const shutdown = async () => {
    server.close();
    await closeMongo();
    await sequelize.close();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
