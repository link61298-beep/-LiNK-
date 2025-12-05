

const fs = require('fs');
const path = require('path');


let sqlite3;
try {
  sqlite3 = require('sqlite3').verbose();
} catch (e) {
  console.error('Missing dependency: sqlite3\nRun:  npm i sqlite3');
  process.exit(1);
}


const exts = new Set(['.sqlite', '.db', '.sqlite3']);
const candidates = [];


const roots = [process.cwd(), path.join(process.cwd(), 'data'), path.join(process.cwd(), 'db')];

function scan(dir, depth = 2) {
  if (depth < 0) return;
  let entries = [];
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const ent of entries) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) scan(p, depth - 1);
    else if (exts.has(path.extname(ent.name).toLowerCase())) {
      try {
        const stat = fs.statSync(p);
        candidates.push({ file: p, mtime: stat.mtimeMs, size: stat.size });
      } catch {}
    }
  }
}
roots.forEach((r) => scan(r));

if (candidates.length === 0) {
  console.error('Could not find a .sqlite/.db file. If your DB has a custom name/path, edit this script and set DB_FILE manually.');
  process.exit(1);
}


candidates.sort((a, b) => b.mtime - a.mtime);
const DB_FILE = candidates[0].file;

console.log('Using DB:', DB_FILE);


const db = new sqlite3.Database(DB_FILE, (err) => {
  if (err) {
    console.error('Failed to open DB:', err);
    process.exit(1);
  }
});

function run(sql) {
  return new Promise((resolve, reject) => {
    db.run(sql, (err) => (err ? reject(err) : resolve()));
  });
}

function get(sql) {
  return new Promise((resolve, reject) => {
    db.get(sql, (err, row) => (err ? reject(err) : resolve(row)));
  });
}

(async () => {
  try {

    const cols = [];
    const pragma = await new Promise((resolve, reject) => {
      db.all("PRAGMA table_info(reports)", (err, rows) => (err ? reject(err) : resolve(rows || [])));
    });
    for (const r of pragma) cols.push(r.name);

    if (cols.includes('user_id')) {
      console.log('Column reports.user_id already exists. Nothing to do.');
      db.close();
      process.exit(0);
    }

    await run('BEGIN');
    await run('ALTER TABLE reports ADD COLUMN user_id INTEGER');
    await run('CREATE INDEX IF NOT EXISTS idx_reports_user_id ON reports(user_id)');
    await run('COMMIT');

    console.log('✅ Added reports.user_id and index.');
  } catch (e) {
    try { await run('ROLLBACK'); } catch {}

    if (String(e.message || e).includes('no such table')) {
      console.error('Error: table "reports" not found. If your table is named differently, change it in this script.');
    } else {
      console.error('Patch error:', e);
    }
    process.exit(1);
  } finally {
    db.close();
  }
})();