const { analyticsCollection } = require('../config/mongo');

// Analytics lives in MongoDB on purpose: every endpoint writes its own document shape,
// with its own field names and nesting. Such a stream of heterogeneous documents cannot be
// folded into fixed SQL tables without either a giant sparse table or a table per endpoint.
//
// Each builder below returns a document that is unique to its endpoint.
// Controllers may enrich it through res.locals.analytics (see controllers/*.js).

// Small helpers used by several builders.
const emailDomain = (email) => (typeof email === 'string' && email.includes('@') ? email.split('@')[1] : null);
const round2 = (n) => Math.round(Number(n) * 100) / 100;
const hoursBetween = (from, to) => (from ? Math.round(((to - new Date(from)) / 36e5) * 100) / 100 : null);

// Builders keyed by "METHOD /full/route/path".
// Every entry produces a structurally different document on purpose.
const builders = {
  // ---- Users -------------------------------------------------------------
  'POST /users/register': (req, res) => {
    const created = res.locals.analytics?.user || {};
    return {
      event: 'user_registered',
      endpoint: 'POST /users/register',
      timestamp: new Date(),
      durationMs: Date.now() - (req._startTime || Date.now()),
      account: {
        user_id: created.user_id ?? null,
        email: created.email ?? req.body?.email ?? null,
        is_owner: Boolean(created.is_owner),
      },
      registration: {
        email_domain: emailDomain(created.email ?? req.body?.email),
        has_initial_settings: Boolean(res.locals.analytics?.settingsCreated),
      },
      request_meta: {
        ip: req.ip,
        user_agent: req.get('user-agent') || null,
        body_keys: Object.keys(req.body || {}),
      },
      outcome: { status_code: res.statusCode, success: res.statusCode < 400 },
    };
  },

  'POST /users/login': (req, res) => {
    const attempt = res.locals.analytics?.login || {};
    return {
      event: 'login_attempt',
      endpoint: 'POST /users/login',
      timestamp: new Date(),
      durationMs: Date.now() - (req._startTime || Date.now()),
      credentials: { email: req.body?.email ?? null, email_domain: emailDomain(req.body?.email) },
      security: {
        ip: req.ip,
        user_agent: req.get('user-agent') || null,
        password_field_present: typeof req.body?.password === 'string',
      },
      attempt: {
        success: Boolean(attempt.success),
        reason: attempt.reason ?? null,
        token_issued: Boolean(attempt.tokenIssued),
        user_id: attempt.user_id ?? null,
      },
    };
  },

  'GET /users/:id': (req, res) => {
    const a = res.locals.analytics?.profileView || {};
    return {
      event: 'user_profile_viewed',
      endpoint: 'GET /users/:id',
      timestamp: new Date(),
      viewer: { authenticated: Boolean(req.user), viewer_id: req.user?.user_id ?? null },
      target: {
        requested_id: Number(req.params.id),
        found: Boolean(a.found),
        is_owner: Boolean(a.isOwner),
      },
      profile: a.found
        ? {
            email: a.email,
            email_domain: emailDomain(a.email),
            products_count: a.productsCount ?? 0,
            member_since_days: a.memberSinceDays ?? null,
          }
        : null,
      outcome: { status_code: res.statusCode },
    };
  },

  // ---- Products ----------------------------------------------------------
  'POST /products': (req, res) => {
    const a = res.locals.analytics?.productCreated || {};
    const created = res.statusCode < 400 && a.product_id != null;
    return {
      event: 'product_create_attempt',
      endpoint: 'POST /products',
      timestamp: new Date(),
      durationMs: Date.now() - (req._startTime || Date.now()),
      outcome: { status_code: res.statusCode, success: created },
      product: created
        ? {
            product_id: a.product_id,
            name: req.body?.name ?? null,
            name_length: String(req.body?.name ?? '').length,
            price: req.body?.price ?? null,
            currency: process.env.CURRENCY || 'UAH',
            description_length: String(req.body?.description ?? '').length,
          }
        : (req.body?.name ? { rejected_name: req.body.name } : null),
      owner: {
        user_id: req.user?.user_id ?? null,
        email: req.user?.email ?? null,
        was_already_owner: Boolean(a.wasAlreadyOwner),
      },
      attributes: {
        initial_count: (a.attributeNames || []).length,
        names: a.attributeNames || [],
      },
    };
  },

  'GET /products': (req, res) => {
    const a = res.locals.analytics?.productList || {};
    return {
      event: 'product_list_viewed',
      endpoint: 'GET /products',
      timestamp: new Date(),
      filters: {
        owner_id: req.query.owner_id ? Number(req.query.owner_id) : null,
        search: req.query.search || null,
        min_price: req.query.min_price ? Number(req.query.min_price) : null,
        max_price: req.query.max_price ? Number(req.query.max_price) : null,
      },
      pagination: { limit: a.limit ?? null, offset: a.offset ?? null },
      result: {
        count: a.count ?? 0,
        total_available: a.totalAvailable ?? 0,
        price_range: a.priceRange ? { min: a.priceRange.min, max: a.priceRange.max } : null,
      },
      client: { ip: req.ip, user_agent: req.get('user-agent') || null },
    };
  },

  'GET /products/:id': (req, res) => {
    const a = res.locals.analytics?.productDetail || {};
    return {
      event: 'product_detail_viewed',
      endpoint: 'GET /products/:id',
      timestamp: new Date(),
      product_id: Number(req.params.id),
      found: Boolean(a.found),
      snapshot: a.found
        ? {
            name: a.name,
            price: a.price,
            owner_id: a.ownerId,
            created_at: a.createdAt,
          }
        : null,
      attributes: a.found
        ? { count: (a.attributeNames || []).length, names: a.attributeNames || [] }
        : null,
      viewer: { authenticated: Boolean(req.user), viewer_id: req.user?.user_id ?? null },
    };
  },

  'PUT /products/:id': (req, res) => {
    const a = res.locals.analytics?.productUpdated || {};
    return {
      event: 'product_updated',
      endpoint: 'PUT /products/:id',
      timestamp: new Date(),
      product_id: Number(req.params.id),
      authorization: { is_owner: Boolean(a.isOwner), status_code: res.statusCode },
      changes: {
        fields: a.changedFields || [],
        before: a.before || null,
        after: a.after || null,
      },
      owner: { user_id: req.user?.user_id ?? null },
    };
  },

  'DELETE /products/:id': (req, res) => {
    const a = res.locals.analytics?.productDeleted || {};
    return {
      event: 'product_deleted',
      endpoint: 'DELETE /products/:id',
      timestamp: new Date(),
      product_id: Number(req.params.id),
      authorization: { is_owner: Boolean(a.isOwner), status_code: res.statusCode },
      removed: a.deleted
        ? { name: a.deleted.name, price: a.deleted.price, lifetime_hours: hoursBetween(a.deleted.created_at, new Date()) }
        : null,
      cascade: { attributes_removed: a.attributesRemoved ?? 0 },
    };
  },

  // ---- Attributes (EAV) --------------------------------------------------
  'POST /products/:id/attributes': (req, res) => {
    const a = res.locals.analytics?.attributeAdded || {};
    const added = res.statusCode < 400 && a.attribute_id != null;
    return {
      event: 'attribute_add_attempt',
      endpoint: 'POST /products/:id/attributes',
      timestamp: new Date(),
      outcome: { status_code: res.statusCode, success: added },
      product_id: Number(req.params.id),
      attribute: {
        attribute_id: a.attribute_id ?? null,
        name: req.body?.attribute_name ?? null,
        value: added ? req.body?.attribute_value ?? null : undefined,
        value_length: added ? String(req.body?.attribute_value ?? '').length : 0,
      },
      owner: { user_id: req.user?.user_id ?? null },
      collection_state: { total_after_insert: a.totalAfterInsert ?? null },
    };
  },

  'GET /products/:id/attributes': (req, res) => {
    const a = res.locals.analytics?.attributesListed || {};
    return {
      event: 'attributes_listed',
      endpoint: 'GET /products/:id/attributes',
      timestamp: new Date(),
      product_id: Number(req.params.id),
      found_product: Boolean(a.foundProduct),
      result: { count: (a.attributes || []).length, names: (a.attributes || []).map((x) => x.attribute_name) },
      grouped_by_name: a.grouped || {},
      viewer: { authenticated: Boolean(req.user) },
    };
  },

  // ---- Settings ----------------------------------------------------------
  'GET /users/:id/settings': (req, res) => {
    const a = res.locals.analytics?.settingsRead || {};
    return {
      event: 'settings_read',
      endpoint: 'GET /users/:id/settings',
      timestamp: new Date(),
      target_user_id: Number(req.params.id),
      requester: { user_id: req.user?.user_id ?? null, is_same_user: req.user?.user_id === Number(req.params.id) },
      settings_shape: { keys: a.keys || [], key_count: (a.keys || []).length },
    };
  },

  'PUT /users/:id/settings': (req, res) => {
    const a = res.locals.analytics?.settingsUpdated || {};
    return {
      event: 'settings_updated',
      endpoint: 'PUT /users/:id/settings',
      timestamp: new Date(),
      target_user_id: Number(req.params.id),
      requester: { user_id: req.user?.user_id ?? null, is_same_user: req.user?.user_id === Number(req.params.id) },
      patch: { keys: Object.keys(req.body || {}) },
      merged: { keys: a.keys || [], key_count: (a.keys || []).length },
    };
  },
};

// Builds the analytics document for a finished request.
// Returns null when the route has no dedicated builder (unknown/technical routes).
function buildEvent(req, res) {
  const routePath = req.route?.path;
  if (!routePath) return null;

  const fullPath = `${req.baseUrl || ''}${routePath}`.replace(/\/$/, '');
  const key = `${req.method} ${fullPath}`;
  const builder = builders[key];
  if (!builder) return null;

  try {
    return builder(req, res);
  } catch (err) {
    console.error('[analytics] builder failed:', err.message);
    return null;
  }
}

// Writes one event to MongoDB. Intentionally not awaited by the request pipeline.
async function record(doc) {
  try {
    await analyticsCollection().insertOne(doc);
  } catch (err) {
    console.error('[analytics] insert failed:', err.message);
  }
}

module.exports = { buildEvent, record, builders };
