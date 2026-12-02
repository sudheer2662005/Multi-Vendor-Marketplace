import 'dotenv/config';
import fs from 'fs';
import bcrypt from 'bcryptjs';
import { pool, q } from './db.js';

const { ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME = 'Platform Admin' } = process.env;
if (!ADMIN_EMAIL || !ADMIN_PASSWORD) { console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD in .env'); process.exit(1); }
const empty = process.argv.includes('--empty');

await pool.query(fs.readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'));
await q("INSERT INTO users(name,email,password_hash,role) VALUES($1,$2,$3,'admin')",
  [ADMIN_NAME, ADMIN_EMAIL.toLowerCase(), await bcrypt.hash(ADMIN_PASSWORD, 10)]);

if (!empty) {
  let seed = 42;
  const rnd = (n) => Math.floor(((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296) * n);
  const catalog = {
    Electronics: [['Wireless Earbuds', 2499], ['Smartwatch', 5999], ['Power Bank 20000mAh', 1799]],
    Fashion: [['Cotton Kurta', 899], ['Denim Jacket', 2199], ['Running Shoes', 3299]],
    Home: [['Ceramic Dinner Set', 2799], ['LED Desk Lamp', 999], ['Cotton Bedsheet Set', 1499]],
    Beauty: [['Vitamin C Serum', 649], ['Herbal Shampoo', 349], ['Sunscreen SPF 50', 499]],
    Books: [['Atomic Habits', 499], ['Clean Code', 1299], ['The Alchemist', 299]],
  };
  const cats = Object.keys(catalog);
  const sellers = [
    ['Aarav Mehta', 'aarav@techhaven.test', 'TechHaven', 'active'],
    ['Diya Nair', 'diya@urbanthread.test', 'Urban Thread', 'active'],
    ['Rohan Gupta', 'rohan@homenest.test', 'HomeNest', 'active'],
    ['Sneha Rao', 'sneha@glowlab.test', 'GlowLab', 'active'],
    ['Karthik Iyer', 'karthik@pagebound.test', 'Pagebound Books', 'active'],
    ['Meera Joshi', 'meera@gadgetgrid.test', 'Gadget Grid', 'suspended'],
    ['Vikram Singh', 'vikram@newleaf.test', 'New Leaf Store', 'pending'], // no products
    ['Ananya Das', 'ananya@stylesutra.test', 'Style Sutra', 'pending'],
  ];
  const hash = await bcrypt.hash('Seller@123', 10);
  const products = [];
  for (const [i, [name, email, store, status]] of sellers.entries()) {
    const [u] = await q("INSERT INTO users(name,email,password_hash,role) VALUES($1,$2,$3,'seller') RETURNING id", [name, email, hash]);
    const [s] = await q('INSERT INTO sellers(user_id,store_name,phone,address,status) VALUES($1,$2,$3,$4,$5) RETURNING id',
      [u.id, store, `+91 98${String(10000000 + i * 1234567).slice(0, 8)}`, `${10 + i} Market Street, Bengaluru`, status]);
    if (i === 6) continue;
    const cat = cats[i % cats.length];
    for (const [pn, price] of catalog[cat]) {
      const [p] = await q('INSERT INTO products(seller_id,name,category,price,stock) VALUES($1,$2,$3,$4,$5) RETURNING id,price',
        [s.id, pn, cat, price, rnd(200)]);
      products.push(p);
    }
  }
  const customers = ['Priya Sharma', 'Rahul Verma', 'Neha Kapoor', 'Arjun Reddy', 'Pooja Menon', 'Sanjay Patel', 'Lakshmi Pillai', 'Imran Khan'];
  const statuses = ['completed', 'completed', 'completed', 'pending', 'cancelled'];
  for (let k = 0; k < 60; k++) {
    const c = customers[rnd(customers.length)];
    const [o] = await q('INSERT INTO orders(customer_name,customer_email,status,created_at) VALUES($1,$2,$3,$4) RETURNING id',
      [c, `${c.split(' ')[0].toLowerCase()}@mail.test`, statuses[rnd(5)], new Date(Date.now() - rnd(180) * 864e5)]);
    for (let j = 0, n = 1 + rnd(3); j < n; j++) {
      const p = products[rnd(products.length)];
      // every 15th order is a bulk order to exercise large revenue values
      await q('INSERT INTO order_items(order_id,product_id,quantity,unit_price) VALUES($1,$2,$3,$4)',
        [o.id, p.id, k % 15 === 0 ? 500 : 1 + rnd(3), p.price]);
    }
  }
}
console.log(`Seeded${empty ? ' (admin only)' : ''}. Admin: ${ADMIN_EMAIL}${empty ? '' : ' | Sellers: password Seller@123'}`);
await pool.end();
