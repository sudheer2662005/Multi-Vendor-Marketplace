import 'dotenv/config';
import pg from 'pg';
const url = process.env.DATABASE_URL || '';
export const pool = new pg.Pool({
  connectionString: url,
  ssl: /supabase|sslmode=require/.test(url) ? { rejectUnauthorized: false } : false,
});
export const q = (text, params) => pool.query(text, params).then((r) => r.rows);
