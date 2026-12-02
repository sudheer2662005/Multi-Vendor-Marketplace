import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { pool } from '../src/db.js';
import { server, call, login, ADMIN } from './helpers.js';

after(async () => { server.close(); await pool.end(); });

test('empty database: dashboard is all zeros and lists are empty', async () => {
  const token = await login(...ADMIN);
  const d = (await call('GET', '/dashboard', { token })).body;
  assert.deepEqual(d, { totalRevenue: 0, totalOrders: 0, pendingOrders: 0, activeSellers: 0, monthlyRevenue: [] });
  assert.deepEqual((await call('GET', '/sellers', { token })).body, []);
  assert.deepEqual((await call('GET', '/categories', { token })).body, []);
});
