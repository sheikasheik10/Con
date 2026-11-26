import express from 'express';
import { randomBytes, timingSafeEqual, createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { db, hydrate, DB_PATH } from './db/index.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'strata-admin';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '200kb' }));

// ---------- static ----------
const nm = (p) => join(__dirname, 'node_modules', p);
app.use('/vendor/gsap', express.static(nm('gsap/dist'), { maxAge: '7d' }));
app.use('/vendor/lenis', express.static(nm('lenis/dist'), { maxAge: '7d' }));
app.use('/vendor/three', express.static(nm('three/build'), { maxAge: '7d' }));
app.use('/img', express.static(join(__dirname, 'public', 'img'), { maxAge: '7d' }));
app.use(express.static(join(__dirname, 'public'), { extensions: ['html'] }));

// ---------- validation helpers ----------
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const str = (v, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const int = (v, min, max) => {
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : null;
};
function bad(res, errors) { return res.status(422).json({ ok: false, errors }); }

// very small in-memory rate limiter for public POSTs
const hits = new Map();
function rateLimit(req, res, next) {
  const key = req.ip + req.path;
  const now = Date.now();
  const list = (hits.get(key) || []).filter((t) => now - t < 60_000);
  if (list.length >= 8) return res.status(429).json({ ok: false, errors: { _: 'Too many requests — try again in a minute.' } });
  list.push(now); hits.set(key, list); next();
}

// ---------- public API ----------
const PROPERTY_TYPES = ['villa', 'apartment', 'penthouse', 'townhouse', 'commercial'];
const PROPERTY_STATUS = ['sale', 'rent', 'offplan'];

app.get('/api/properties', (req, res) => {
  const where = ['published = 1'];
  const args = [];
  const { type, status, q, sort } = req.query;
  if (PROPERTY_TYPES.includes(type)) { where.push('type = ?'); args.push(type); }
  if (PROPERTY_STATUS.includes(status)) { where.push('status = ?'); args.push(status); }
  if (q) { where.push('(title LIKE ? OR city LIKE ? OR location LIKE ?)'); const l = `%${str(q, 60)}%`; args.push(l, l, l); }
  const min = int(req.query.min, 0, 1e9); if (min) { where.push('price >= ?'); args.push(min); }
  const max = int(req.query.max, 0, 1e9); if (max) { where.push('price <= ?'); args.push(max); }
  const beds = int(req.query.beds, 0, 20); if (beds) { where.push('beds >= ?'); args.push(beds); }
  const order = { 'price-asc': 'price ASC', 'price-desc': 'price DESC', newest: 'year DESC, id DESC', area: 'area DESC' }[sort]
    || 'featured DESC, id ASC';
  const rows = db.prepare(`SELECT * FROM properties WHERE ${where.join(' AND ')} ORDER BY ${order}`).all(...args);
  res.json({ ok: true, items: rows.map(hydrate) });
});

app.get('/api/properties/:slug', (req, res) => {
  const row = db.prepare('SELECT * FROM properties WHERE slug = ? AND published = 1').get(str(req.params.slug, 120));
  if (!row) return res.status(404).json({ ok: false });
  res.json({ ok: true, item: hydrate(row) });
});

app.get('/api/projects', (_req, res) => {
  res.json({ ok: true, items: db.prepare('SELECT * FROM projects ORDER BY sort ASC, id ASC').all() });
});

app.get('/api/stats', (_req, res) => {
  const q = (sql) => db.prepare(sql).get().n;
  res.json({
    ok: true,
    listings: q('SELECT COUNT(*) n FROM properties WHERE published = 1'),
    offplan: q("SELECT COUNT(*) n FROM properties WHERE published = 1 AND status = 'offplan'"),
    activeSites: 14,
  });
});

app.post('/api/inquiries', rateLimit, (req, res) => {
  const b = req.body || {};
  const d = { name: str(b.name, 120), email: str(b.email, 160), phone: str(b.phone, 40), company: str(b.company, 120),
    interest: str(b.interest, 60), budget: str(b.budget, 60), message: str(b.message, 3000) };
  const e = {};
  if (d.name.length < 2) e.name = 'Please tell us your name.';
  if (!EMAIL.test(d.email)) e.email = 'That email doesn’t look right.';
  if (d.message.length < 5) e.message = 'A few words about the project, please.';
  if (Object.keys(e).length) return bad(res, e);
  const r = db.prepare('INSERT INTO inquiries (name,email,phone,company,interest,budget,message) VALUES (?,?,?,?,?,?,?)')
    .run(d.name, d.email, d.phone, d.company, d.interest, d.budget, d.message);
  res.status(201).json({ ok: true, id: Number(r.lastInsertRowid) });
});

app.post('/api/viewings', rateLimit, (req, res) => {
  const b = req.body || {};
  const d = { property_id: int(b.property_id, 1, 1e9), name: str(b.name, 120), email: str(b.email, 160), phone: str(b.phone, 40),
    date: str(b.date, 10), time: str(b.time, 10), message: str(b.message, 1000) };
  const e = {};
  if (!d.property_id || !db.prepare('SELECT 1 FROM properties WHERE id = ?').get(d.property_id)) e.property_id = 'Unknown property.';
  if (d.name.length < 2) e.name = 'Please tell us your name.';
  if (!EMAIL.test(d.email)) e.email = 'That email doesn’t look right.';
  const now = new Date();
  const todayISO = new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date) || d.date < todayISO) e.date = 'Pick a date from today on.';
  if (Object.keys(e).length) return bad(res, e);
  const r = db.prepare('INSERT INTO viewings (property_id,name,email,phone,date,time,message) VALUES (?,?,?,?,?,?,?)')
    .run(d.property_id, d.name, d.email, d.phone, d.date, d.time, d.message);
  res.status(201).json({ ok: true, id: Number(r.lastInsertRowid) });
});

app.post('/api/quotes', rateLimit, (req, res) => {
  const b = req.body || {};
  const d = { project_type: str(b.project_type, 60), area: int(b.area, 100, 5_000_000), floors: int(b.floors, 1, 200),
    finish: str(b.finish, 30), timeline: str(b.timeline, 30), estimate_low: int(b.estimate_low, 0, 1e12), estimate_high: int(b.estimate_high, 0, 1e12),
    name: str(b.name, 120), email: str(b.email, 160), phone: str(b.phone, 40) };
  const e = {};
  if (!d.project_type) e.project_type = 'Choose a project type.';
  if (!d.area) e.area = 'Enter the floor area.';
  if (!d.floors) e.floors = 'Enter the number of floors.';
  if (!d.finish) e.finish = 'Choose a finish level.';
  if (d.name.length < 2) e.name = 'Please tell us your name.';
  if (!EMAIL.test(d.email)) e.email = 'That email doesn’t look right.';
  if (Object.keys(e).length) return bad(res, e);
  const r = db.prepare(`INSERT INTO quotes (project_type,area,floors,finish,timeline,estimate_low,estimate_high,name,email,phone)
    VALUES (?,?,?,?,?,?,?,?,?,?)`).run(d.project_type, d.area, d.floors, d.finish, d.timeline, d.estimate_low, d.estimate_high, d.name, d.email, d.phone);
  res.status(201).json({ ok: true, id: Number(r.lastInsertRowid) });
});

app.post('/api/subscribe', rateLimit, (req, res) => {
  const email = str(req.body?.email, 160).toLowerCase();
  if (!EMAIL.test(email)) return bad(res, { email: 'That email doesn’t look right.' });
  db.prepare('INSERT OR IGNORE INTO subscribers (email) VALUES (?)').run(email);
  res.status(201).json({ ok: true });
});

// ---------- admin ----------
const sessions = new Map(); // token -> expiry
const sha = (s) => createHash('sha256').update(String(s)).digest();

app.post('/api/admin/login', rateLimit, (req, res) => {
  const ok = timingSafeEqual(sha(req.body?.password ?? ''), sha(ADMIN_PASSWORD));
  if (!ok) return res.status(401).json({ ok: false, errors: { password: 'Wrong password.' } });
  const token = randomBytes(24).toString('hex');
  sessions.set(token, Date.now() + 1000 * 60 * 60 * 12);
  res.json({ ok: true, token });
});

function auth(req, res, next) {
  const token = (req.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const exp = sessions.get(token);
  if (!exp || exp < Date.now()) { sessions.delete(token); return res.status(401).json({ ok: false }); }
  next();
}

app.get('/api/admin/overview', auth, (_req, res) => {
  const n = (t, w = '') => db.prepare(`SELECT COUNT(*) n FROM ${t} ${w}`).get().n;
  const recent = db.prepare(`
    SELECT 'inquiry' kind, id, name, email, interest AS detail, created_at, status FROM inquiries
    UNION ALL SELECT 'viewing', v.id, v.name, v.email, p.title, v.created_at, v.status FROM viewings v LEFT JOIN properties p ON p.id = v.property_id
    UNION ALL SELECT 'quote', id, name, email, project_type, created_at, status FROM quotes
    ORDER BY created_at DESC LIMIT 8`).all();
  res.json({ ok: true,
    counts: {
      inquiries: n('inquiries'), inquiriesNew: n('inquiries', "WHERE status='new'"),
      viewings: n('viewings'), viewingsNew: n('viewings', "WHERE status='new'"),
      quotes: n('quotes'), quotesNew: n('quotes', "WHERE status='new'"),
      subscribers: n('subscribers'), properties: n('properties'),
    },
    pipeline: db.prepare('SELECT COALESCE(SUM(estimate_high),0) n FROM quotes').get().n,
    recent,
  });
});

const TABLES = {
  inquiries: 'SELECT * FROM inquiries ORDER BY id DESC',
  viewings: `SELECT v.*, p.title AS property_title, p.slug AS property_slug FROM viewings v
             LEFT JOIN properties p ON p.id = v.property_id ORDER BY v.id DESC`,
  quotes: 'SELECT * FROM quotes ORDER BY id DESC',
  subscribers: 'SELECT * FROM subscribers ORDER BY id DESC',
};
const STATUSES = ['new', 'contacted', 'closed'];

app.get('/api/admin/:table(inquiries|viewings|quotes|subscribers)', auth, (req, res) => {
  res.json({ ok: true, items: db.prepare(TABLES[req.params.table]).all() });
});
app.patch('/api/admin/:table(inquiries|viewings|quotes)/:id', auth, (req, res) => {
  const status = str(req.body?.status, 20);
  if (!STATUSES.includes(status)) return bad(res, { status: 'Invalid status.' });
  db.prepare(`UPDATE ${req.params.table} SET status = ? WHERE id = ?`).run(status, int(req.params.id, 1, 1e9));
  res.json({ ok: true });
});
app.delete('/api/admin/:table(inquiries|viewings|quotes|subscribers)/:id', auth, (req, res) => {
  db.prepare(`DELETE FROM ${req.params.table} WHERE id = ?`).run(int(req.params.id, 1, 1e9));
  res.json({ ok: true });
});

// properties CRUD
app.get('/api/admin/properties', auth, (_req, res) => {
  res.json({ ok: true, items: db.prepare('SELECT * FROM properties ORDER BY id DESC').all().map(hydrate) });
});

function readProperty(b) {
  const lines = (v) => (Array.isArray(v) ? v : String(v || '').split(/\n|,/)).map((s) => str(s, 200)).filter(Boolean);
  const d = {
    title: str(b.title, 120), type: str(b.type, 20), status: str(b.status, 20), price: int(b.price, 0, 1e10),
    location: str(b.location, 120), city: str(b.city, 120), beds: int(b.beds, 0, 50) ?? 0, baths: int(b.baths, 0, 50) ?? 0,
    area: int(b.area, 1, 1e8), year: int(b.year, 1800, 2100), tag: str(b.tag, 30) || null, featured: b.featured ? 1 : 0,
    published: b.published === false || b.published === 0 ? 0 : 1,
    summary: str(b.summary, 300), description: str(b.description, 5000), cover: str(b.cover, 300),
    gallery: JSON.stringify(lines(b.gallery)), amenities: JSON.stringify(lines(b.amenities)),
  };
  const e = {};
  if (d.title.length < 2) e.title = 'Title is required.';
  if (!PROPERTY_TYPES.includes(d.type)) e.type = 'Choose a type.';
  if (!PROPERTY_STATUS.includes(d.status)) e.status = 'Choose a status.';
  if (d.price == null) e.price = 'Price is required.';
  if (!d.location) e.location = 'Location is required.';
  if (!d.city) e.city = 'City is required.';
  if (!d.area) e.area = 'Area is required.';
  if (!d.cover) e.cover = 'Cover image path is required.';
  return { d, e };
}
const slugify = (s) => s.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').slice(0, 80) || 'property';

app.post('/api/admin/properties', auth, (req, res) => {
  const { d, e } = readProperty(req.body || {});
  if (Object.keys(e).length) return bad(res, e);
  let slug = slugify(d.title), i = 2;
  while (db.prepare('SELECT 1 FROM properties WHERE slug = ?').get(slug)) slug = `${slugify(d.title)}-${i++}`;
  const r = db.prepare(`INSERT INTO properties (slug,title,type,status,price,location,city,beds,baths,area,year,tag,featured,published,summary,description,cover,gallery,amenities)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(slug, d.title, d.type, d.status, d.price, d.location, d.city, d.beds, d.baths, d.area,
    d.year, d.tag, d.featured, d.published, d.summary, d.description, d.cover, d.gallery, d.amenities);
  res.status(201).json({ ok: true, id: Number(r.lastInsertRowid), slug });
});

app.put('/api/admin/properties/:id', auth, (req, res) => {
  const id = int(req.params.id, 1, 1e9);
  if (!db.prepare('SELECT 1 FROM properties WHERE id = ?').get(id)) return res.status(404).json({ ok: false });
  const { d, e } = readProperty(req.body || {});
  if (Object.keys(e).length) return bad(res, e);
  db.prepare(`UPDATE properties SET title=?,type=?,status=?,price=?,location=?,city=?,beds=?,baths=?,area=?,year=?,tag=?,featured=?,published=?,
    summary=?,description=?,cover=?,gallery=?,amenities=? WHERE id=?`).run(d.title, d.type, d.status, d.price, d.location, d.city, d.beds, d.baths,
    d.area, d.year, d.tag, d.featured, d.published, d.summary, d.description, d.cover, d.gallery, d.amenities, id);
  res.json({ ok: true });
});

app.delete('/api/admin/properties/:id', auth, (req, res) => {
  db.prepare('DELETE FROM properties WHERE id = ?').run(int(req.params.id, 1, 1e9));
  res.json({ ok: true });
});

app.use('/api', (_req, res) => res.status(404).json({ ok: false }));
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(err.status || 500).json({ ok: false, errors: { _: 'Something went wrong on our side.' } });
});

app.listen(PORT, () => {
  console.log(`\n  STRATA running → http://localhost:${PORT}`);
  console.log(`  Admin          → http://localhost:${PORT}/admin  (password: ${process.env.ADMIN_PASSWORD ? '[from ADMIN_PASSWORD]' : ADMIN_PASSWORD})`);
  console.log(`  Database       → ${DB_PATH}\n`);
});
