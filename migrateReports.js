const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./database.db');

db.serialize(() => {
  db.run(`ALTER TABLE reports ADD COLUMN verified_by INTEGER;`, err => {
    if (err && !err.message.includes('duplicate column')) console.error(err);
  });

  db.run(`ALTER TABLE reports ADD COLUMN verified_pair_id INTEGER;`, err => {
    if (err && !err.message.includes('duplicate column')) console.error(err);
  });
});

db.close(() => {
  console.log('Migration finished');
});