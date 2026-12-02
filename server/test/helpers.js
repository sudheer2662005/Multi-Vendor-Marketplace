import app from '../src/app.js';
export const server = app.listen(0);
const base = () => `http://localhost:${server.address().port}/api`;
export async function call(method, path, { token, body } = {}) {
  const res = await fetch(base() + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}
export const login = async (email, password) => (await call('POST', '/auth/login', { body: { email, password } })).body.token;
export const ADMIN = [process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD];
