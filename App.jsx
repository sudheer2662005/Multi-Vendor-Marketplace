import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { BrowserRouter, Routes, Route, Navigate, NavLink, Link, Outlet, useNavigate, useParams } from 'react-router-dom';
import { LayoutDashboard, Users, LogOut, Menu, X, IndianRupee, ShoppingCart, Store, Clock, Search, ArrowLeft, Loader2, AlertCircle, Inbox, CheckCircle2, Mail, Phone, MapPin } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';

const API = import.meta.env.VITE_API_URL || '/api';
const money = (n) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(n) || 0);
const compact = (n) => new Intl.NumberFormat('en-IN', { notation: 'compact' }).format(n);
const fmt = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { dateStyle: 'medium' }) : '—');

async function api(path, opts = {}) {
  const token = localStorage.getItem('token');
  let res;
  try {
    res = await fetch(API + path, { ...opts, headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) }, body: opts.body && JSON.stringify(opts.body) });
  } catch { throw new Error('Cannot reach the server. Check that the API is running.'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token && !path.startsWith('/auth')) { localStorage.clear(); location.href = '/login'; }
    throw Object.assign(new Error(data.error || 'Request failed'), { errors: data.errors });
  }
  return data;
}

const Ctx = createContext();
const useApp = () => useContext(Ctx);

function Provider({ children }) {
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('user') || 'null'));
  const [toasts, setToasts] = useState([]);
  const toast = useCallback((msg, type = 'success') => {
    const id = Math.random();
    setToasts((t) => [...t, { id, msg, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500);
  }, []);
  const login = ({ token, user }) => { localStorage.setItem('token', token); localStorage.setItem('user', JSON.stringify(user)); setUser(user); };
  const logout = () => { localStorage.clear(); setUser(null); };
  return (
    <Ctx.Provider value={{ user, login, logout, toast }}>
      {children}
      <div className="fixed right-4 top-4 z-50 space-y-2" role="status">
        {toasts.map((t) => (
          <div key={t.id} className={`flex items-center gap-2 rounded-lg px-4 py-3 text-sm font-medium text-white shadow-lg ${t.type === 'error' ? 'bg-red-600' : 'bg-teal-700'}`}>
            {t.type === 'error' ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}{t.msg}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

function useFetch(path) {
  const [s, setS] = useState({ data: null, loading: true, error: null });
  const load = useCallback(() => {
    setS((x) => ({ ...x, loading: true, error: null }));
    api(path).then((data) => setS({ data, loading: false, error: null })).catch((e) => setS({ data: null, loading: false, error: e.message }));
  }, [path]);
  useEffect(() => { load(); }, [load]);
  return { ...s, reload: load };
}

const Spinner = () => <div className="flex justify-center py-16 text-teal-700"><Loader2 className="animate-spin" /></div>;
const ErrorBox = ({ msg, retry }) => (
  <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center text-sm text-red-700">
    <AlertCircle className="mx-auto mb-2" />{msg}
    {retry && <button onClick={retry} className="mx-auto mt-3 block font-medium underline">Try again</button>}
  </div>
);
const Empty = ({ text }) => <div className="py-14 text-center text-sm text-slate-500"><Inbox className="mx-auto mb-2 text-slate-300" size={36} />{text}</div>;
const Card = ({ className = '', children }) => <div className={`rounded-xl bg-white shadow-sm ring-1 ring-slate-200 ${className}`}>{children}</div>;
const BADGE = { active: 'bg-emerald-100 text-emerald-700', suspended: 'bg-red-100 text-red-700', pending: 'bg-amber-100 text-amber-700', completed: 'bg-emerald-100 text-emerald-700', cancelled: 'bg-slate-200 text-slate-600' };
const Badge = ({ status }) => <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${BADGE[status]}`}>{status}</span>;


const Table = ({ cols, children }) => (
  <div className="w-full overflow-x-auto">
    <table className="w-full min-w-[850px] border-collapse text-left text-sm">
      <thead className="bg-slate-50 text-xs font-semibold text-slate-500">
        <tr>
          {cols.map((c) => (
            <th key={c} className="whitespace-nowrap px-4 py-3">
              {c}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {children}
      </tbody>
    </table>
  </div>
);



function Protected({ role }) {
  const { user } = useApp();
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) return <Navigate to={`/sellers/${user.sellerId}`} replace />;
  return <Outlet />;
}

function Layout() {
  const { user, logout } = useApp();
  const [open, setOpen] = useState(false);
  const links = user.role === 'admin' ? [['/', 'Dashboard', LayoutDashboard], ['/sellers', 'Sellers', Users]] : [[`/sellers/${user.sellerId}`, 'My store', Store]];
  return (
    <div className="min-h-screen lg:pl-64">
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-slate-900 p-4 text-slate-300 transition-transform lg:translate-x-0 ${open ? '' : '-translate-x-full'}`}>
        <div className="mb-8 flex items-center justify-between px-2 text-lg font-bold text-white">
          <span className="flex items-center gap-2"><Store className="text-teal-400" /> Bazaar Admin</span>
          <button className="lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu"><X /></button>
        </div>
        <nav className="flex-1 space-y-1">
          {links.map(([to, label, Icon]) => (
            <NavLink key={to} to={to} end onClick={() => setOpen(false)} className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${isActive ? 'bg-teal-600 text-white' : 'hover:bg-slate-800'}`}><Icon size={18} />{label}</NavLink>
          ))}
        </nav>
        <div className="border-t border-slate-700 pt-4">
          <p className="truncate px-2 text-sm font-medium text-white">{user.name}</p>
          <p className="truncate px-2 text-xs capitalize text-slate-400">{user.role}</p>
          <button onClick={logout} className="mt-3 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm hover:bg-slate-800"><LogOut size={18} />Sign out</button>
        </div>
      </aside>
      {open && <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setOpen(false)} />}
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b bg-white px-4 py-3 lg:hidden">
        <button onClick={() => setOpen(true)} aria-label="Open menu"><Menu /></button><b>Bazaar Admin</b>
      </header>
      <main className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8"><Outlet /></main>
    </div>
  );
}

const PASS_RE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
function AuthPage({ signup }) {
  const { login, toast, user } = useApp();
  const [f, setF] = useState({ name: '', storeName: '', email: '', password: '' });
  const [errs, setErrs] = useState({});
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to="/" replace />;
  const fields = [...(signup ? [['name', 'Full name', 'text'], ['storeName', 'Store name', 'text']] : []), ['email', 'Email', 'email'], ['password', 'Password', 'password']];
  const submit = async (e) => {
    e.preventDefault();
    const v = {};
    if (signup && !f.name.trim()) v.name = 'Name is required';
    if (signup && !f.storeName.trim()) v.storeName = 'Store name is required';
    if (!/^\S+@\S+\.\S+$/.test(f.email)) v.email = 'Enter a valid email';
    if (!f.password) v.password = 'Password is required';
    else if (signup && !PASS_RE.test(f.password)) v.password = 'Min 8 chars with upper, lower and a number';
    setErrs(v);
    if (Object.keys(v).length) return;
    setBusy(true);
    try { login(await api(signup ? '/auth/signup' : '/auth/login', { method: 'POST', body: f })); toast(signup ? 'Account created. An admin must approve your store.' : 'Signed in'); }
    catch (er) { setErrs(er.errors || {}); toast(er.message, 'error'); }
    finally { setBusy(false); }
  };
  return (
    <div className="grid min-h-screen place-items-center bg-slate-100 p-4">
      <Card className="w-full max-w-md p-8">
        <h1 className="text-2xl font-bold">{signup ? 'Open your store' : 'Sign in'}</h1>
        <p className="mb-6 mt-1 text-sm text-slate-500">{signup ? 'Create a seller account to list products.' : 'Use your admin or seller account.'}</p>
        <form onSubmit={submit} noValidate className="space-y-4">
          {fields.map(([k, l, t]) => (
            <div key={k}>
              <label htmlFor={k} className="mb-1 block text-sm font-medium">{l}</label>
              <input id={k} type={t} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} className={`w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-teal-600 ${errs[k] ? 'border-red-400' : 'border-slate-300'}`} />
              {errs[k] && <p className="mt-1 text-xs text-red-600">{errs[k]}</p>}
            </div>
          ))}
          <button disabled={busy} className="w-full rounded-lg bg-teal-700 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60">{busy ? 'Please wait…' : signup ? 'Create account' : 'Sign in'}</button>
        </form>
        <p className="mt-5 text-center text-sm text-slate-500">
          {signup ? <>Already have an account? <Link className="font-medium text-teal-700" to="/login">Sign in</Link></> : <>New seller? <Link className="font-medium text-teal-700" to="/signup">Create an account</Link></>}
        </p>
      </Card>
    </div>
  );
}

function Dashboard() {
  const { data, loading, error, reload } = useFetch('/dashboard');
  if (loading) return <Spinner />;
  if (error) return <ErrorBox msg={error} retry={reload} />;
  const cards = [
    ['Total revenue', money(data.totalRevenue), IndianRupee, 'bg-emerald-100 text-emerald-700'],
    ['Total orders', data.totalOrders.toLocaleString('en-IN'), ShoppingCart, 'bg-sky-100 text-sky-700'],
    ['Active sellers', data.activeSellers.toLocaleString('en-IN'), Store, 'bg-teal-100 text-teal-700'],
    ['Pending orders', data.pendingOrders.toLocaleString('en-IN'), Clock, 'bg-amber-100 text-amber-700'],
  ];
  return (
    <>
      <h1 className="mb-6 text-2xl font-bold">Dashboard</h1>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(([l, v, Icon, c]) => (
          <Card key={l} className="flex items-center gap-4 p-5">
            <div className={`rounded-lg p-3 ${c}`}><Icon size={22} /></div>
            <div className="min-w-0"><p className="text-sm text-slate-500">{l}</p><p className="truncate text-2xl font-bold">{v}</p></div>
          </Card>
        ))}
      </div>
      <Card className="mt-6 p-5">
        <h2 className="mb-4 font-semibold">Completed-order revenue by month</h2>
        {data.monthlyRevenue.length ? (
          <div className="h-72"><ResponsiveContainer><BarChart data={data.monthlyRevenue}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="month" fontSize={12} />
            <YAxis tickFormatter={compact} fontSize={12} width={50} /><Tooltip formatter={(v) => money(v)} />
            <Bar dataKey="revenue" fill="#0f766e" radius={[4, 4, 0, 0]} />
          </BarChart></ResponsiveContainer></div>
        ) : <Empty text="No orders yet. Revenue will appear here once orders are placed." />}
      </Card>
    </>
  );
}

const TABS = [['', 'All Sellers'], ['active', 'Active'], ['suspended', 'Suspended'], ['pending', 'Pending Approval']];
const inp = 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-teal-600';
function Sellers() {
  const nav = useNavigate();
  const [f, setF] = useState({ search: '', status: '', category: '', from: '', to: '' });
  const [text, setText] = useState('');
  useEffect(() => { const t = setTimeout(() => setF((x) => ({ ...x, search: text })), 350); return () => clearTimeout(t); }, [text]);
  const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString();
  const { data, loading, error, reload } = useFetch('/sellers?' + qs);
  const cats = useFetch('/categories');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const filtered = Object.values(f).some(Boolean);
  return (
    <>
      <h1 className="mb-6 text-2xl font-bold">Sellers</h1>
      <div className="mb-4 flex flex-wrap gap-1 border-b border-slate-200">
        {TABS.map(([v, l]) => (
          <button key={l} onClick={() => setF({ ...f, status: v })} className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium ${f.status === v ? 'border-teal-700 text-teal-800' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>{l}</button>
        ))}
      </div>
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative lg:col-span-2"><Search size={16} className="absolute left-3 top-3 text-slate-400" />
          <input className={`${inp} w-full pl-9`} placeholder="Search seller, email or product" value={text} onChange={(e) => setText(e.target.value)} aria-label="Search" /></div>
        <select className={inp} value={f.status} onChange={set('status')} aria-label="Status"><option value="">Any status</option>{TABS.slice(1).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <select className={inp} value={f.category} onChange={set('category')} aria-label="Category"><option value="">Any category</option>{(cats.data || []).map((c) => <option key={c}>{c}</option>)}</select>
        <input type="date" className={inp} value={f.from} onChange={set('from')} aria-label="Ordered from" />
        <input type="date" className={inp} value={f.to} onChange={set('to')} aria-label="Ordered to" />
      </div>
      <Card>
        {loading ? <Spinner /> : error ? <div className="p-4"><ErrorBox msg={error} retry={reload} /></div>
          : !data.length ? (
            <Empty text={filtered ? 'No sellers match these filters.' : 'No sellers yet. Sellers appear here after they sign up.'} />
          ) : (
            <Table cols={['Seller', 'Email', 'Products', 'Total revenue', 'Last order', 'Status']}>
              {data.map((s) => (
                <tr key={s.id} onClick={() => nav(`/sellers/${s.id}`)} className="cursor-pointer hover:bg-slate-50">
                  <td className="px-4 py-3"><Link to={`/sellers/${s.id}`} className="font-medium text-teal-800" onClick={(e) => e.stopPropagation()}>{s.name}</Link><div className="text-xs text-slate-500">{s.store_name}</div></td>
                  <td className="px-4 py-3">{s.email}</td><td className="px-4 py-3">{s.product_count}</td>
                  <td className="px-4 py-3 font-medium">{money(s.total_revenue)}</td><td className="px-4 py-3">{fmt(s.last_order)}</td>
                  <td className="px-4 py-3"><Badge status={s.status} /></td>
                </tr>
              ))}
            </Table>
          )}
      </Card>
      {filtered && !loading && <button className="mt-3 text-sm font-medium text-teal-700 underline" onClick={() => { setText(''); setF({ search: '', status: '', category: '', from: '', to: '' }); }}>Clear all filters</button>}
    </>
  );
}


function Section({ title, res, cols, empty, children }) {
  return (
    <Card className="mt-6">
      <h2 className="border-b border-slate-100 p-4 font-semibold">
        {title}
      </h2>

      {res.loading ? (
        <Spinner />
      ) : res.error ? (
        <div className="p-4">
          <ErrorBox msg={res.error} retry={res.reload} />
        </div>
      ) : !res.data?.length ? (
        <Empty text={empty || 'No records found'} />
      ) : (
        <Table cols={cols}>
          {res.data.map((item, index) => {
            const cells = children(item);

            return (
              <tr key={item.id ?? index} className="hover:bg-slate-50">
                {cells.map((cell, cellIndex) => (
                  <td
                    key={cellIndex}
                    className="max-w-[260px] break-words px-4 py-3 align-top text-slate-700"
                  >
                    {cell}
                  </td>
                ))}
              </tr>
            );
          })}
        </Table>
      )}
    </Card>
  );
}



function SellerDetail() {
  const { id } = useParams();
  const { user, toast } = useApp();

  const s = useFetch(`/sellers/${id}`);
  const p = useFetch(`/sellers/${id}/products`);
  const o = useFetch(`/sellers/${id}/orders`);

  const [busy, setBusy] = useState(false);
  const [showAddProduct, setShowAddProduct] = useState(false);

  const [product, setProduct] = useState({
    name: '',
    category: '',
    price: '',
    stock: ''
  });

  if (s.loading) return <Spinner />;
  if (s.error) return <ErrorBox msg={s.error} retry={s.reload} />;

  const d = s.data;

  const setStatus = async (status) => {
    setBusy(true);

    try {
      await api(`/sellers/${id}/status`, {
        method: 'PATCH',
        body: { status }
      });

      toast('Seller status updated');
      s.reload();
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const actions = {
    pending: 'active',
    active: 'suspended',
    suspended: 'active'
  }[d.status];

  const handleAddProduct = async (e) => {
    e.preventDefault();

    if (
      !product.name.trim() ||
      !product.category.trim() ||
      product.price === '' ||
      product.stock === ''
    ) {
      toast('Please fill in all product fields', 'error');
      return;
    }

    setBusy(true);

    try {
      await api(`/sellers/${id}/products`, {
        method: 'POST',
        body: {
          name: product.name,
          category: product.category,
          price: Number(product.price),
          stock: Number(product.stock)
        }
      });

      toast('Product added successfully');

      setProduct({
        name: '',
        category: '',
        price: '',
        stock: ''
      });

      setShowAddProduct(false);
      p.reload();
      s.reload();
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

    // ---------- Update Seller Order Status ----------

  const updateOrderStatus = async (orderId, status) => {
    setBusy(true);

    try {
      await api(`/sellers/${id}/orders/${orderId}/status`, {
        method: 'PATCH',
        body: { status }
      });

      toast('Order status updated');
      o.reload();
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {user.role === 'admin' && (
        <Link to="/sellers" className="text-sm text-blue-600">
          ← All sellers
        </Link>
      )}

      <Card className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold">{d.store_name}</h2>
            <p className="text-gray-500">{d.name}</p>
            <p className="text-sm text-gray-500">{d.email}</p>
            <p className="text-sm text-gray-500">{d.phone || 'No phone added'}</p>
            <p className="text-sm text-gray-500">{d.address || 'No address added'}</p>
          </div>

          <span className="rounded-full bg-gray-100 px-3 py-1 text-sm capitalize">
            {d.status}
          </span>
        </div>

        {user.role === 'admin' && (
          <div className="mt-4 flex gap-2">
            <button
              disabled={busy}
              onClick={() => setStatus(actions)}
              className="rounded-lg bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
            >
              {d.status === 'pending' ? 'Activate Seller' :
               d.status === 'active' ? 'Suspend Seller' : 'Activate Seller'}
            </button>
          </div>
        )}
      </Card>

      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card className="p-5">
          <p className="text-sm text-gray-500">Products</p>
          <h3 className="mt-2 text-2xl font-bold">{d.product_count}</h3>
        </Card>

        <Card className="p-5">
          <p className="text-sm text-gray-500">Orders</p>
          <h3 className="mt-2 text-2xl font-bold">{d.order_count}</h3>
        </Card>

        <Card className="p-5">
          <p className="text-sm text-gray-500">Revenue</p>
          <h3 className="mt-2 text-2xl font-bold">
            ₹{Number(d.total_revenue).toLocaleString('en-IN')}
          </h3>
        </Card>
      </div>

      <div className="mt-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold">Products</h2>

          {user.role === 'seller' && (
            <button
              onClick={() => setShowAddProduct(!showAddProduct)}
              className="rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700"
            >
              {showAddProduct ? 'Cancel' : '+ Add Product'}
            </button>
          )}
        </div>

        {showAddProduct && user.role === 'seller' && (
          <Card className="mb-5 p-5">
            <h3 className="mb-4 text-lg font-semibold">Add New Product</h3>

            <form onSubmit={handleAddProduct} className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-medium">
                  Product Name
                </label>
                <input
                  type="text"
                  required
                  maxLength={150}
                  value={product.name}
                  onChange={(e) => setProduct({ ...product, name: e.target.value })}
                  placeholder="Enter product name"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">
                  Category
                </label>
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={product.category}
                  onChange={(e) => setProduct({ ...product, category: e.target.value })}
                  placeholder="Example: Electronics"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">
                  Price (₹)
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  step="0.01"
                  value={product.price}
                  onChange={(e) => setProduct({ ...product, price: e.target.value })}
                  placeholder="Enter price"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">
                  Stock Quantity
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  step="1"
                  value={product.stock}
                  onChange={(e) => setProduct({ ...product, stock: e.target.value })}
                  placeholder="Enter stock quantity"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2"
                />
              </div>

              <div className="md:col-span-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-lg bg-blue-600 px-5 py-2 text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {busy ? 'Adding...' : 'Save Product'}
                </button>
              </div>
            </form>
          </Card>
        )}

        <Section
  title="Products"
  res={p}
  cols={['Name', 'Category', 'Price', 'Stock']}
  empty="No products found"
>
  {(x) => [
    x.name,
    x.category,
    `₹${Number(x.price).toLocaleString('en-IN')}`,
    x.stock
  ]}
</Section>
      </div>

      <div className="mt-6">
       <Section
  title="Order history"
  res={o}
  cols={['Order ID', 'Customer', 'Email', 'Items', 'Amount', 'Status', 'Date', 'Action']}
  empty="No orders found"
>
  {(x) => [
    `#${x.id}`,
    x.customer_name,
    x.customer_email,
    x.items,
    `₹${Number(x.amount).toLocaleString('en-IN')}`,
    <span className="capitalize font-medium">{x.status}</span>,
    new Date(x.created_at).toLocaleDateString('en-IN'),
    <div className="flex items-center gap-2">
      <select
        id={`order-status-${x.id}`}
        defaultValue={x.status}
        className="rounded-lg border border-slate-300 px-2 py-2 text-sm"
      >
        {['pending', 'processing', 'shipped', 'delivered', 'cancelled'].map(status => (
          <option key={status} value={status}>
            {status.charAt(0).toUpperCase() + status.slice(1)}
          </option>
        ))}
      </select>

      <button
        type="button"
        disabled={busy}
        onClick={() => {
          const status = document.getElementById(`order-status-${x.id}`).value;
          updateOrderStatus(x.id, status);
        }}
        className="rounded-lg bg-indigo-600 px-3 py-2 text-white text-sm hover:bg-indigo-700 disabled:opacity-50"
      >
        Update
      </button>
    </div>
  ]}
</Section>
      </div>
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Provider>
        <Routes>
          <Route path="/login" element={<AuthPage />} />
          <Route path="/signup" element={<AuthPage signup />} />
          <Route element={<Protected />}>
            <Route element={<Layout />}>
              <Route path="/sellers/:id" element={<SellerDetail />} />
              <Route element={<Protected role="admin" />}>
                <Route path="/" element={<Dashboard />} />
                <Route path="/sellers" element={<Sellers />} />
              </Route>
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Provider>
    </BrowserRouter>
  );
}
