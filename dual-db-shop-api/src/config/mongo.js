require('dotenv').config();
const { MongoClient } = require('mongodb');

// MongoDB connection used only for analytics.
// Analytics is an append-only stream of events with no relations and no fixed schema,
// so it is deliberately kept out of the relational database.
const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017';
const dbName = process.env.MONGO_DB || 'shop_analytics';

const client = new MongoClient(uri);

let db = null;

// Connect once and reuse the same client for the whole process lifetime.
async function connectMongo() {
  if (db) return db;
  await client.connect();
  db = client.db(dbName);
  // Index on timestamp keeps the analytics collection queryable as it grows quickly.
  await db.collection('analytics_events').createIndex({ timestamp: -1 });
  console.log(`[mongo] connected to ${dbName}`);
  return db;
}

// Analytics collection accessor (throws if used before connectMongo()).
function analyticsCollection() {
  if (!db) throw new Error('MongoDB is not connected yet');
  return db.collection('analytics_events');
}

async function closeMongo() {
  await client.close();
  db = null;
}

module.exports = { connectMongo, analyticsCollection, closeMongo };
