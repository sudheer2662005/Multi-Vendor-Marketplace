
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { q } from './db.js';

const SECRET = process.env.JWT_SECRET;

if (!SECRET) {
  console.error('JWT_SECRET is missing. Check your .env file.');
  process.exit(1);
}

const app = express();

app.use(cors({ origin: process.env.CLIENT_URL || true }));
app.use(express.json());

const wrap = (fn) => (req, res, next) => fn(req, res).catch(next);

const fail = (res, code, error, errors) =>
  res.status(code).json({ error, errors });

const sign = (u, sellerId) =>
  jwt.sign(
    { id: u.id, role: u.role, sellerId },
    SECRET,
    { expiresIn: '1d' }
  );

const auth = (...roles) => (req, res, next) => {
  try {
    req.user = jwt.verify(
      (req.headers.authorization || '').replace('Bearer ', ''),
      SECRET
    );
  } catch {
    return fail(res, 401, 'Authentication required');
  }

  if (roles.length && !roles.includes(req.user.role)) {
    return fail(res, 403, 'Forbidden: insufficient permissions');
  }

  next();
};

const REV =
  "COALESCE(SUM(oi.quantity * oi.unit_price) FILTER (WHERE o.status = 'completed'), 0)";

const STATUSES = ['active', 'suspended', 'pending'];

// ---------- Authentication ----------

app.post('/api/auth/signup', wrap(async (req, res) => {
  const { name, email, password, storeName } = req.body || {};

  const errors = {};

  if (!name?.trim()) errors.name = 'Name is required';
  if (!storeName?.trim()) errors.storeName = 'Store name is required';

  if (!/^\S+@\S+\.\S+$/.test(email || '')) {
    errors.email = 'Enter a valid email';
  }

  if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/.test(password || '')) {
    errors.password = 'Min 8 chars with upper, lower and a number';
  }

  if (Object.keys(errors).length) {
    return fail(res, 400, 'Validation failed', errors);
  }

  try {
    const [u] = await q(
      `INSERT INTO users(name,email,password_hash,role)
       VALUES($1,$2,$3,'seller')
       RETURNING id,name,email,role`,
      [
        name.trim(),
        email.toLowerCase(),
        await bcrypt.hash(password, 10)
      ]
    );

    const [s] = await q(
      `INSERT INTO sellers(user_id,store_name)
       VALUES($1,$2) RETURNING id`,
      [u.id, storeName.trim()]
    );

    res.status(201).json({
      token: sign(u, s.id),
      user: { ...u, sellerId: s.id }
    });
  } catch (e) {
    if (e.code === '23505') {
      return fail(
        res,
        409,
        'Email already registered',
        { email: 'Email already registered' }
      );
    }

    throw e;
  }
}));

app.post('/api/auth/login', wrap(async (req, res) => {
  const { email, password } = req.body || {};

  if (!email || !password) {
    return fail(res, 400, 'Email and password are required');
  }

  const [u] = await q(
    'SELECT * FROM users WHERE email=$1',
    [String(email).toLowerCase()]
  );

  if (!u || !(await bcrypt.compare(password, u.password_hash))) {
    return fail(res, 401, 'Incorrect email or password');
  }

  const [s] = await q(
    'SELECT id FROM sellers WHERE user_id=$1',
    [u.id]
  );

  res.json({
    token: sign(u, s?.id ?? null),
    user: {
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      sellerId: s?.id ?? null
    }
  });
}));

// ---------- Dashboard ----------

app.get('/api/dashboard', auth('admin'), wrap(async (req, res) => {
  const [[rev], [ord], [sel], months] = await Promise.all([
    q(`SELECT ${REV} AS v
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id`),

    q(`SELECT
       COUNT(*)::int AS total,
       COUNT(*) FILTER (WHERE status='pending')::int AS pending
       FROM orders`),

    q(`SELECT COUNT(*)::int AS n
       FROM sellers WHERE status='active'`),

    q(`SELECT
       to_char(date_trunc('month', o.created_at), 'Mon YY') AS month,
       ${REV} AS revenue
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       GROUP BY date_trunc('month', o.created_at)
       ORDER BY date_trunc('month', o.created_at)`)
  ]);

  res.json({
    totalRevenue: Number(rev.v),
    totalOrders: ord.total,
    pendingOrders: ord.pending,
    activeSellers: sel.n,
    monthlyRevenue: months.map((m) => ({
      month: m.month,
      revenue: Number(m.revenue)
    }))
  });
}));

app.get('/api/categories', auth('admin'), wrap(async (req, res) => {
  res.json(
    (await q('SELECT DISTINCT category FROM products ORDER BY category'))
      .map((r) => r.category)
  );
}));

// ---------- Sellers ----------

app.get('/api/sellers', auth('admin'), wrap(async (req, res) => {
  const { search, status, category, from, to } = req.query;

  const p = [];
  const w = [];

  const add = (v) => {
    p.push(v);
    return '$' + p.length;
  };

  if (search) {
    const s = add(`%${search}%`);

    w.push(`(
      u.name ILIKE ${s}
      OR u.email ILIKE ${s}
      OR EXISTS (
        SELECT 1 FROM products x
        WHERE x.seller_id = s.id AND x.name ILIKE ${s}
      )
    )`);
  }

  if (status) {
    if (!STATUSES.includes(status)) {
      return fail(res, 400, 'Invalid status');
    }

    w.push(`s.status = ${add(status)}`);
  }

  if (category) {
    w.push(
      `EXISTS (
        SELECT 1 FROM products x
        WHERE x.seller_id = s.id
        AND x.category = ${add(category)}
      )`
    );
  }

  if (from || to) {
    const c = [];

    if (from) c.push(`o2.created_at >= ${add(from)}::date`);
    if (to) c.push(`o2.created_at < ${add(to)}::date + 1`);

    w.push(`EXISTS (
      SELECT 1
      FROM order_items i2
      JOIN products p2 ON p2.id = i2.product_id
      JOIN orders o2 ON o2.id = i2.order_id
      WHERE p2.seller_id = s.id
      AND ${c.join(' AND ')}
    )`);
  }

  const rows = await q(`
    SELECT
      s.id,
      u.name,
      u.email,
      s.store_name,
      s.status,
      (SELECT COUNT(*)::int
       FROM products x WHERE x.seller_id = s.id) AS product_count,
      COALESCE(r.revenue, 0) AS total_revenue,
      r.last_order
    FROM sellers s
    JOIN users u ON u.id = s.user_id
    LEFT JOIN (
      SELECT
        p.seller_id,
        SUM(oi.quantity * oi.unit_price)
          FILTER (WHERE o.status = 'completed') AS revenue,
        MAX(o.created_at) AS last_order
      FROM order_items oi
      JOIN products p ON p.id = oi.product_id
      JOIN orders o ON o.id = oi.order_id
      GROUP BY p.seller_id
    ) r ON r.seller_id = s.id
    ${w.length ? 'WHERE ' + w.join(' AND ') : ''}
    ORDER BY s.created_at DESC
  `, p);

  res.json(rows);
}));

// ---------- Seller Access Control ----------

const sellerAccess = (req, res, next) => {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id < 1) {
    return fail(res, 400, 'Invalid seller id');
  }

  if (
    req.user.role !== 'admin' &&
    req.user.sellerId !== id
  ) {
    return fail(
      res,
      403,
      'Forbidden: you can only view your own store'
    );
  }

  req.sellerId = id;
  next();
};

// ---------- Seller Details ----------

app.get('/api/sellers/:id', auth(), sellerAccess, wrap(async (req, res) => {
  const [s] = await q(`
    SELECT
      s.id,
      u.name,
      u.email,
      s.store_name,
      s.phone,
      s.address,
      s.status,
      s.created_at,
      (SELECT COUNT(*)::int
       FROM products WHERE seller_id = s.id) AS product_count,
      (SELECT COUNT(DISTINCT oi.order_id)::int
       FROM order_items oi
       JOIN products p ON p.id = oi.product_id
       WHERE p.seller_id = s.id) AS order_count,
      COALESCE((
        SELECT SUM(oi.quantity * oi.unit_price)
        FROM order_items oi
        JOIN orders o ON o.id = oi.order_id
        JOIN products p ON p.id = oi.product_id
        WHERE p.seller_id = s.id
        AND o.status = 'completed'
      ), 0) AS total_revenue
    FROM sellers s
    JOIN users u ON u.id = s.user_id
    WHERE s.id = $1
  `, [req.sellerId]);

  if (!s) return fail(res, 404, 'Seller not found');

  res.json(s);
}));

// ---------- Get Seller Products ----------

app.get('/api/sellers/:id/products', auth(), sellerAccess, wrap(async (req, res) => {
  const rows = await q(`
    SELECT id, name, category, price, stock
    FROM products
    WHERE seller_id = $1
    ORDER BY created_at DESC
  `, [req.sellerId]);

  res.json(rows);
}));

// ---------- ADD PRODUCT (NEW FEATURE) ----------

app.post('/api/sellers/:id/products', auth('seller'), sellerAccess, wrap(async (req, res) => {
  const { name, category, price, stock } = req.body || {};

  if (
    typeof name !== 'string' ||
    !name.trim() ||
    name.trim().length > 150
  ) {
    return fail(res, 400, 'Product name is required (maximum 150 characters)');
  }

  if (
    typeof category !== 'string' ||
    !category.trim() ||
    category.trim().length > 60
  ) {
    return fail(res, 400, 'Category is required (maximum 60 characters)');
  }

  if (price === undefined || price === null || price === '') {
    return fail(res, 400, 'Price is required');
  }

  const productPrice = Number(price);
  const productStock = Number(stock);

  if (!Number.isFinite(productPrice) || productPrice < 0) {
    return fail(res, 400, 'Price must be a valid non-negative number');
  }

  if (!Number.isInteger(productStock) || productStock < 0) {
    return fail(res, 400, 'Stock must be a non-negative whole number');
  }

  const seller = await q(
    'SELECT status FROM sellers WHERE id = $1',
    [req.sellerId]
  );

  if (!seller.length || seller[0].status !== 'active') {
    return fail(res, 403, 'Only active sellers can add products');
  }

  const rows = await q(`
    INSERT INTO products (seller_id, name, category, price, stock)
    VALUES ($1, $2, $3, $4, $5)
    RETURNING id, name, category, price, stock
  `, [
    req.sellerId,
    name.trim(),
    category.trim(),
    productPrice,
    productStock
  ]);

  res.status(201).json(rows[0]);
}));

// ---------- Seller Orders ----------

app.get('/api/sellers/:id/orders', auth(), sellerAccess, wrap(async (req, res) => {
  const rows = await q(`
    SELECT
      o.id,
      o.customer_name,
      o.customer_email,
      f.status,
      o.created_at,
      SUM(oi.quantity * oi.unit_price) AS amount,
      string_agg(p.name || ' x' || oi.quantity, ', ') AS items
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.id
    JOIN products p ON p.id = oi.product_id
    JOIN seller_order_fulfillments f
      ON f.order_id = o.id AND f.seller_id = p.seller_id
    WHERE p.seller_id = $1
    GROUP BY o.id, f.status
    ORDER BY o.created_at DESC
  `, [req.sellerId]);

  res.json(rows);
}));

// ---------- Update Seller Order Status ----------

app.patch('/api/sellers/:id/orders/:orderId/status', auth('seller'), sellerAccess, wrap(async (req, res) => {
  const { status } = req.body || {};

  const allowed = ['processing', 'shipped', 'delivered', 'cancelled'];

  if (!allowed.includes(status)) {
    return fail(res, 400, 'Invalid order status');
  }

  const rows = await q(`
    UPDATE seller_order_fulfillments
    SET status = $1, updated_at = now()
    WHERE order_id = $2
      AND seller_id = $3
      AND status IN ('pending', 'processing', 'shipped')
    RETURNING id, order_id, seller_id, status
  `, [status, Number(req.params.orderId), req.sellerId]);

  if (!rows.length) {
    return fail(res, 404, 'Order not found or status cannot be changed');
  }

  res.json({
    message: 'Order status updated successfully',
    fulfillment: rows[0]
  });
}));

// ---------- Update Seller Status (Admin) ----------

app.patch('/api/sellers/:id/status', auth('admin'), sellerAccess, wrap(async (req, res) => {
  const { status } = req.body || {};

  if (!STATUSES.includes(status)) {
    return fail(
      res,
      400,
      'Status must be active, suspended or pending'
    );
  }

  const rows = await q(
    'UPDATE sellers SET status=$1 WHERE id=$2 RETURNING id,status',
    [status, req.sellerId]
  );

  if (!rows.length) {
    return fail(res, 404, 'Seller not found');
  }

  res.json(rows[0]);
}));

// ---------- Error Handling ----------

app.use((req, res) => {
  fail(res, 404, 'Route not found');
});

app.use((e, req, res, next) => {
  console.error(e);

  if (
    e.type === 'entity.parse.failed' ||
    e.code?.startsWith('22')
  ) {
    return fail(res, 400, 'Invalid input');
  }

  fail(res, 500, 'Internal server error');
});

export default app;
