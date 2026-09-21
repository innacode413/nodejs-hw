/**
 * Seed script: drives the real HTTP API to produce non-empty test data in both databases.
 * It registers several users, has them create products with EAV attributes from different owners,
 * performs some failed logins, views, edits and deletes,
 * so that MySQL holds real shop data and MongoDB accumulates many different analytics events.
 *
 * Usage: node scripts/seed.js   (the server must be running)
 */
require('dotenv').config();

const BASE = `http://localhost:${process.env.PORT || 4000}`;

async function call(method, path, { token, body } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'seed-script/1.0',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, data };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  console.log('Seeding via', BASE);

  // ---- Users -------------------------------------------------------------
  const users = [
    { email: 'olena@shop.com', password: 'password123' },
    { email: 'taras@shop.com', password: 'password123' },
    { email: 'maria@shop.com', password: 'password123' },
    { email: 'ihor@shop.com', password: 'password123' },
    { email: 'sofia@shop.com', password: 'password123' },
  ];

  const tokens = {};
  for (const u of users) {
    const reg = await call('POST', '/users/register', { body: u });
    console.log('register', u.email, '->', reg.status);
    // A duplicate registration is also a useful analytics signal.
    if (u === users[1]) {
      const dup = await call('POST', '/users/register', { body: u });
      console.log('register duplicate', u.email, '->', dup.status);
    }
    const login = await call('POST', '/users/login', { body: u });
    console.log('login', u.email, '->', login.status);
    if (login.data && login.data.token) tokens[u.email] = login.data.token;
  }

  // Failed logins: unknown user and wrong password.
  console.log('login unknown ->', (await call('POST', '/users/login', { body: { email: 'ghost@shop.com', password: 'whatever1' } })).status);
  console.log('login wrong pass ->', (await call('POST', '/users/login', { body: { email: 'olena@shop.com', password: 'wrongpass' } })).status);

  // ---- Products with attributes from different owners ---------------------
  const catalogue = [
    {
      owner: 'olena@shop.com',
      product: { name: 'MacBook Pro 14', description: 'Apple laptop, M3 Pro, 18GB RAM', price: 95000, attributes: [
        { attribute_name: 'color', attribute_value: 'space black' },
        { attribute_name: 'ram', attribute_value: '18GB' },
        { attribute_name: 'storage', attribute_value: '512GB SSD' },
        { attribute_name: 'weight', attribute_value: '1.6kg' },
      ] },
    },
    {
      owner: 'olena@shop.com',
      product: { name: 'iPhone 15 Pro', description: 'Titanium smartphone', price: 52000, attributes: [
        { attribute_name: 'color', attribute_value: 'natural titanium' },
        { attribute_name: 'storage', attribute_value: '256GB' },
      ] },
    },
    {
      owner: 'taras@shop.com',
      product: { name: 'Cotton T-Shirt', description: 'Basic unisex t-shirt', price: 750, attributes: [
        { attribute_name: 'size', attribute_value: 'L' },
        { attribute_name: 'material', attribute_value: '100% cotton' },
        { attribute_name: 'color', attribute_value: 'white' },
      ] },
    },
    {
      owner: 'taras@shop.com',
      product: { name: 'Leather Jacket', description: 'Genuine leather jacket', price: 6200, attributes: [
        { attribute_name: 'size', attribute_value: 'M' },
        { attribute_name: 'material', attribute_value: 'leather' },
      ] },
    },
    {
      owner: 'maria@shop.com',
      product: { name: 'Espresso Machine', description: 'Semi-automatic coffee machine', price: 15400, attributes: [
        { attribute_name: 'power', attribute_value: '1350W' },
        { attribute_name: 'weight', attribute_value: '4.4kg' },
        { attribute_name: 'pressure', attribute_value: '15 bar' },
      ] },
    },
    {
      owner: 'maria@shop.com',
      product: { name: 'Ceramic Mug Set', description: 'Set of four mugs', price: 890, attributes: [
        { attribute_name: 'color', attribute_value: 'grey' },
        { attribute_name: 'volume', attribute_value: '350ml' },
      ] },
    },
    {
      owner: 'ihor@shop.com',
      product: { name: 'Road Bike Helmet', description: 'Lightweight cycling helmet', price: 2350, attributes: [
        { attribute_name: 'size', attribute_value: '55-58cm' },
        { attribute_name: 'color', attribute_value: 'red' },
        { attribute_name: 'weight', attribute_value: '260g' },
      ] },
    },
  ];

  const productIds = [];
  for (const entry of catalogue) {
    const res = await call('POST', '/products', { token: tokens[entry.owner], body: entry.product });
    console.log('create product', entry.product.name, '->', res.status);
    if (res.data && res.data.product_id) productIds.push(res.data.product_id);
  }

  // Extra attribute added after creation (separate endpoint).
  if (productIds.length > 1) {
    const extra = await call('POST', `/products/${productIds[1]}/attributes`, {
      token: tokens['olena@shop.com'],
      body: { attribute_name: 'battery_health', attribute_value: '98%' },
    });
    console.log('add attribute ->', extra.status);

    // Non-owner tries to edit someone else's product (must be 403).
    const forbidden = await call('PUT', `/products/${productIds[1]}`, {
      token: tokens['maria@shop.com'],
      body: { price: 1 },
    });
    console.log('non-owner update ->', forbidden.status);

    // Unauthenticated creation attempt (must be 401).
    const unauth = await call('POST', '/products', { body: { name: 'Hack', price: 1 } });
    console.log('unauthenticated create ->', unauth.status);
  }

  // ---- Additional attributes ---------------------------------------------
  const extraAttributes = [
    { id: productIds[0], token: tokens['olena@shop.com'], attr: { attribute_name: 'warranty', attribute_value: '24 months' } },
    { id: productIds[2], token: tokens['taras@shop.com'], attr: { attribute_name: 'fit', attribute_value: 'regular' } },
    { id: productIds[4], token: tokens['maria@shop.com'], attr: { attribute_name: 'material', attribute_value: 'stainless steel' } },
    { id: productIds[5], token: tokens['maria@shop.com'], attr: { attribute_name: 'dishwasher_safe', attribute_value: 'yes' } },
  ];
  for (const item of extraAttributes) {
    if (!item.id) continue;
    const res = await call('POST', `/products/${item.id}/attributes`, { token: item.token, body: item.attr });
    console.log('add attribute', item.attr.attribute_name, '->', res.status);
  }

  // ---- Browsing traffic --------------------------------------------------
  for (let i = 0; i < 8; i += 1) {
    await call('GET', `/products?limit=3&offset=${i * 3}`);
    await call('GET', `/products?owner_id=${(i % users.length) + 1}`);
    await call('GET', `/products?min_price=500&max_price=60000`);
    if (i % 2 === 0) await call('GET', '/products?search=Pro');
    await call('GET', `/products/${productIds[i % productIds.length]}`);
    await call('GET', `/products/${productIds[i % productIds.length]}/attributes`);
    await call('GET', `/users/${(i % users.length) + 1}`);
    await sleep(25);
  }

  // ---- Owner edits -------------------------------------------------------
  const edits = [
    { id: productIds[2], token: tokens['taras@shop.com'], body: { price: 690 } },
    { id: productIds[2], token: tokens['taras@shop.com'], body: { description: 'Basic unisex t-shirt, updated price' } },
    { id: productIds[0], token: tokens['olena@shop.com'], body: { price: 92500, description: 'Apple laptop, M3 Pro, price drop' } },
    { id: productIds[4], token: tokens['maria@shop.com'], body: { price: 14900 } },
    { id: productIds[3], token: tokens['taras@shop.com'], body: { description: 'Genuine leather jacket, size M' } },
  ];
  for (const e of edits) {
    if (!e.id) continue;
    const res = await call('PUT', `/products/${e.id}`, { token: e.token, body: e.body });
    console.log('owner update product', e.id, '->', res.status);
  }

  // A second deletion keeps the "product_deleted" stream non-trivial.
  if (productIds.length > 3) {
    const del = await call('DELETE', `/products/${productIds[productIds.length - 1]}`, { token: tokens['ihor@shop.com'] });
    console.log('owner delete ->', del.status);
  }

  // ---- Settings traffic --------------------------------------------------
  if (tokens['olena@shop.com']) {
    await call('PUT', '/users/1/settings', {
      token: tokens['olena@shop.com'],
      body: { language: 'uk', theme: 'dark', currency: 'UAH', notifications: { email: true, sms: false } },
    });
    await call('PUT', '/users/1/settings', {
      token: tokens['olena@shop.com'],
      body: { theme: 'light', timezone: 'Europe/Kyiv', notifications: { email: true, sms: true } },
    });
    await call('GET', '/users/1/settings', { token: tokens['olena@shop.com'] });
  }
  if (tokens['taras@shop.com']) {
    await call('PUT', '/users/2/settings', {
      token: tokens['taras@shop.com'],
      body: { language: 'en', currency: 'USD', density: 'compact' },
    });
    await call('GET', '/users/2/settings', { token: tokens['taras@shop.com'] });
  }

  await sleep(500); // let the fire-and-forget analytics writes land
  console.log('Seed finished.');
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
