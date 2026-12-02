import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { pool, q } from '../src/db.js';
import { server, call, login, ADMIN } from './helpers.js';

let admin, seller, sellerId, otherId, zeroId;
before(async () => {
  admin = await login(...ADMIN);
  seller = await login('aarav@techhaven.test', 'Seller@123');
  const rows = await q("SELECT s.id, u.email FROM sellers s JOIN users u ON u.id=s.user_id");
  sellerId = rows.find((r) => r.email === 'aarav@techhaven.test').id;
  otherId = rows.find((r) => r.email === 'diya@urbanthread.test').id;
  zeroId = rows.find((r) => r.email === 'vikram@newleaf.test').id;
});
after(async () => { server.close(); await pool.end(); });

const valid = { name: 'Test User', storeName: 'Test Store', email: 'new@test.dev', password: 'Strong@123' };

test('signup: empty fields rejected with field errors', async () => {
  const r = await call('POST', '/auth/signup', { body: {} });
  assert.equal(r.status, 400);
  assert.deepEqual(Object.keys(r.body.errors).sort(), ['email', 'name', 'password', 'storeName']);
});
test('signup: weak passwords rejected', async () => {
  for (const password of ['short1A', 'alllowercase1', 'NoDigitsHere', 'ALLUPPER123'])
    assert.equal((await call('POST', '/auth/signup', { body: { ...valid, password } })).status, 400, password);
});
test('signup: success always creates a seller, even if role=admin is sent', async () => {
  const r = await call('POST', '/auth/signup', { body: { ...valid, role: 'admin' } });
  assert.equal(r.status, 201);
  assert.equal(r.body.user.role, 'seller');
  const [row] = await q("SELECT u.role, s.status FROM users u JOIN sellers s ON s.user_id=u.id WHERE u.email=$1", [valid.email]);
  assert.deepEqual(row, { role: 'seller', status: 'pending' });
  assert.equal((await call('GET', '/dashboard', { token: r.body.token })).status, 403);
});
test('signup: duplicate email (case-insensitive) returns 409', async () => {
  const r = await call('POST', '/auth/signup', { body: { ...valid, email: 'AARAV@techhaven.test' } });
  assert.equal(r.status, 409);
});
test('login: wrong password, unknown email and missing fields', async () => {
  assert.equal((await call('POST', '/auth/login', { body: { email: ADMIN[0], password: 'wrong' } })).status, 401);
  assert.equal((await call('POST', '/auth/login', { body: { email: 'nobody@x.dev', password: 'x' } })).status, 401);
  assert.equal((await call('POST', '/auth/login', { body: {} })).status, 400);
});
test('authorization: no token 401, bad token 401, seller on admin routes 403', async () => {
  assert.equal((await call('GET', '/dashboard')).status, 401);
  assert.equal((await call('GET', '/dashboard', { token: 'garbage' })).status, 401);
  for (const p of ['/dashboard', '/sellers', '/categories'])
    assert.equal((await call('GET', p, { token: seller })).status, 403, p);
  assert.equal((await call('PATCH', `/sellers/${sellerId}/status`, { token: seller, body: { status: 'active' } })).status, 403);
});
test('authorization: seller sees only own store', async () => {
  assert.equal((await call('GET', `/sellers/${sellerId}`, { token: seller })).status, 200);
  for (const p of [`/sellers/${otherId}`, `/sellers/${otherId}/products`, `/sellers/${otherId}/orders`])
    assert.equal((await call('GET', p, { token: seller })).status, 403, p);
});
test('dashboard: all four values match independent SQL', async () => {
  const [exp] = await q(`SELECT
    (SELECT COALESCE(SUM(oi.quantity*oi.unit_price),0) FROM order_items oi JOIN orders o ON o.id=oi.order_id WHERE o.status='completed')::float AS rev,
    (SELECT COUNT(*) FROM orders)::int AS orders,
    (SELECT COUNT(*) FROM sellers WHERE status='active')::int AS active,
    (SELECT COUNT(*) FROM orders WHERE status='pending')::int AS pending`);
  const { body } = await call('GET', '/dashboard', { token: admin });
  assert.equal(body.totalRevenue, exp.rev);
  assert.equal(body.totalOrders, exp.orders);
  assert.equal(body.activeSellers, exp.active);
  assert.equal(body.pendingOrders, exp.pending);
  assert.ok(body.totalRevenue > 100000, 'large revenue values are handled as numbers');
  assert.equal(body.monthlyRevenue.reduce((a, m) => a + m.revenue, 0), exp.rev);
});
test('sellers list: tabs match DB counts and per-seller revenue sums to dashboard total', async () => {
  const all = (await call('GET', '/sellers', { token: admin })).body;
  assert.ok(all.length >= 8);
  for (const st of ['active', 'suspended', 'pending']) {
    const [{ n }] = await q('SELECT COUNT(*)::int n FROM sellers WHERE status=$1', [st]);
    const r = await call('GET', `/sellers?status=${st}`, { token: admin });
    assert.equal(r.body.length, n, st);
    assert.ok(r.body.every((s) => s.status === st));
  }
  const dash = (await call('GET', '/dashboard', { token: admin })).body;
  assert.equal(all.reduce((a, s) => a + Number(s.total_revenue), 0), dash.totalRevenue);
});
test('sellers list: search by name, email and product; no-result search is an empty array', async () => {
  const by = async (s) => (await call('GET', `/sellers?search=${encodeURIComponent(s)}`, { token: admin })).body;
  assert.equal((await by('Aarav')).length, 1);
  assert.equal((await by('urbanthread')).length, 1);
  assert.ok((await by('Wireless Earbuds')).some((s) => s.email === 'aarav@techhaven.test'));
  assert.deepEqual(await by('zzz-no-such-thing'), []);
  assert.deepEqual(await by("'; DROP TABLE users;--"), []);
  assert.ok((await q('SELECT 1 FROM users LIMIT 1')).length);
});
test('sellers list: category and date filters, invalid input rejected', async () => {
  const cat = (await call('GET', '/sellers?category=Books', { token: admin })).body;
  assert.ok(cat.length >= 1 && cat.every((s) => s.product_count > 0));
  assert.deepEqual((await call('GET', '/sellers?from=2999-01-01', { token: admin })).body, []);
  assert.ok((await call('GET', '/sellers?from=2000-01-01&to=2999-01-01', { token: admin })).body.length > 0);
  assert.equal((await call('GET', '/sellers?status=bogus', { token: admin })).status, 400);
  assert.equal((await call('GET', '/sellers?from=not-a-date', { token: admin })).status, 400);
  assert.deepEqual((await call('GET', '/sellers?status=pending&category=Books', { token: admin })).body, []);
});
test('seller with zero products: details, products and orders are empty, not errors', async () => {
  const d = await call('GET', `/sellers/${zeroId}`, { token: admin });
  assert.equal(d.status, 200);
  assert.equal(d.body.product_count, 0);
  assert.equal(Number(d.body.total_revenue), 0);
  assert.deepEqual((await call('GET', `/sellers/${zeroId}/products`, { token: admin })).body, []);
  assert.deepEqual((await call('GET', `/sellers/${zeroId}/orders`, { token: admin })).body, []);
});
test('seller details: profile, products and order history are consistent', async () => {
  const d = (await call('GET', `/sellers/${sellerId}`, { token: admin })).body;
  const p = (await call('GET', `/sellers/${sellerId}/products`, { token: admin })).body;
  const o = (await call('GET', `/sellers/${sellerId}/orders`, { token: admin })).body;
  assert.equal(p.length, d.product_count);
  assert.equal(o.length, d.order_count);
  const completed = o.filter((x) => x.status === 'completed').reduce((a, x) => a + Number(x.amount), 0);
  assert.equal(completed, Number(d.total_revenue));
  assert.ok(d.email && d.phone && d.address);
});
test('seller status update: valid, invalid, unknown id; invalid ids and routes', async () => {
  const set = (id, status) => call('PATCH', `/sellers/${id}/status`, { token: admin, body: { status } });
  assert.equal((await set(zeroId, 'active')).status, 200);
  assert.equal((await set(zeroId, 'pending')).status, 200);
  assert.equal((await set(zeroId, 'banned')).status, 400);
  assert.equal((await set(999999, 'active')).status, 404);
  assert.equal((await call('GET', '/sellers/abc', { token: admin })).status, 400);
  assert.equal((await call('GET', '/sellers/999999', { token: admin })).status, 404);
  assert.equal((await call('GET', '/nope')).status, 404);
});
