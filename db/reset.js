// Deletes the local database file so it is re-created and re-seeded on next start.
import { rmSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const path = process.env.DB_PATH || join(__dirname, '..', 'data', 'strata.db');
for (const f of [path, `${path}-wal`, `${path}-shm`]) if (existsSync(f)) rmSync(f);
console.log('[db] reset — the database will be re-seeded on next start.');
