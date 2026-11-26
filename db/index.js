// Local SQLite database (Node's built-in `node:sqlite`, no native builds needed).
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { seed } from './seed.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
export const DB_PATH = process.env.DB_PATH || join(__dirname, '..', 'data', 'strata.db');
mkdirSync(dirname(DB_PATH), { recursive: true });

export const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

db.exec(`
CREATE TABLE IF NOT EXISTS properties (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  slug        TEXT NOT NULL UNIQUE,
  title       TEXT NOT NULL,
  type        TEXT NOT NULL,            -- villa | apartment | penthouse | townhouse | commercial
  status      TEXT NOT NULL,            -- sale | rent | offplan
  price       INTEGER NOT NULL,         -- USD (monthly when status = rent)
  location    TEXT NOT NULL,
  city        TEXT NOT NULL,
  beds        INTEGER DEFAULT 0,
  baths       INTEGER DEFAULT 0,
  area        INTEGER NOT NULL,         -- sq ft
  year        INTEGER,
  tag         TEXT,                     -- Hot, New, Exclusive ...
  featured    INTEGER DEFAULT 0,
  summary     TEXT,
  description TEXT,
  cover       TEXT NOT NULL,
  gallery     TEXT DEFAULT '[]',        -- JSON array of image paths
  amenities   TEXT DEFAULT '[]',        -- JSON array of strings
  published   INTEGER DEFAULT 1,
  created_at  TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS projects (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  title     TEXT NOT NULL,
  category  TEXT NOT NULL,
  location  TEXT NOT NULL,
  year      INTEGER NOT NULL,
  scale     TEXT,
  value     TEXT,
  image     TEXT NOT NULL,
  summary   TEXT,
  sort      INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS inquiries (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL,
  email      TEXT NOT NULL,
  phone      TEXT,
  company    TEXT,
  interest   TEXT,
  budget     TEXT,
  message    TEXT,
  status     TEXT DEFAULT 'new',        -- new | contacted | closed
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS viewings (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  property_id INTEGER REFERENCES properties(id) ON DELETE SET NULL,
  name        TEXT NOT NULL,
  email       TEXT NOT NULL,
  phone       TEXT,
  date        TEXT NOT NULL,
  time        TEXT,
  message     TEXT,
  status      TEXT DEFAULT 'new',
  created_at  TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS quotes (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  project_type TEXT NOT NULL,
  area         INTEGER NOT NULL,
  floors       INTEGER NOT NULL,
  finish       TEXT NOT NULL,
  timeline     TEXT,
  estimate_low  INTEGER,
  estimate_high INTEGER,
  name         TEXT NOT NULL,
  email        TEXT NOT NULL,
  phone        TEXT,
  status       TEXT DEFAULT 'new',
  created_at   TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS subscribers (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  email      TEXT NOT NULL UNIQUE,
  created_at TEXT DEFAULT (datetime('now'))
);
`);

const count = db.prepare('SELECT COUNT(*) AS n FROM properties').get().n;
if (count === 0) seed(db);

// ---------- helpers ----------
const JSON_FIELDS = ['gallery', 'amenities'];
export function hydrate(row) {
  if (!row) return row;
  const out = { ...row };
  for (const f of JSON_FIELDS) {
    if (typeof out[f] === 'string') {
      try { out[f] = JSON.parse(out[f]); } catch { out[f] = []; }
    }
  }
  if ('featured' in out) out.featured = !!out.featured;
  if ('published' in out) out.published = !!out.published;
  return out;
}
