/**
 * MongoDB snapshot: exports the analytics collection to JSON files (the driver equivalent of mongoexport).
 * It writes one full export plus one file per event type, so the different document shapes are easy to inspect.
 *
 * Usage: node scripts/exportMongo.js
 */
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { MongoClient } = require('mongodb');

const OUT_DIR = path.join(__dirname, '..', 'snapshots', 'mongodb');

async function main() {
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017';
  const dbName = process.env.MONGO_DB || 'shop_analytics';

  const client = new MongoClient(uri);
  await client.connect();
  const docs = await client.db(dbName).collection('analytics_events').find({}).sort({ timestamp: 1 }).toArray();
  await client.close();

  fs.mkdirSync(OUT_DIR, { recursive: true });

  // Remove files from a previous export so renamed events never leave stale snapshots behind.
  for (const file of fs.readdirSync(OUT_DIR)) {
    if (file.endsWith('.json')) fs.unlinkSync(path.join(OUT_DIR, file));
  }

  // Full export.
  fs.writeFileSync(path.join(OUT_DIR, 'analytics_events.json'), JSON.stringify(docs, null, 2));

  // Grouped by event type to show that every endpoint has its own document structure.
  const byEvent = {};
  for (const doc of docs) {
    const key = doc.event || 'unknown';
    byEvent[key] = byEvent[key] || [];
    byEvent[key].push(doc);
  }
  for (const [event, list] of Object.entries(byEvent)) {
    fs.writeFileSync(path.join(OUT_DIR, `event_${event}.json`), JSON.stringify(list, null, 2));
  }

  console.log(`Exported ${docs.length} analytics events to ${OUT_DIR}`);
  for (const [event, list] of Object.entries(byEvent)) {
    console.log(`  ${event}: ${list.length}`);
  }
}

main().catch((err) => {
  console.error('Mongo export failed:', err);
  process.exit(1);
});
