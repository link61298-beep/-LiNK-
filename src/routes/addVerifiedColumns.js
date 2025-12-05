
const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./database.db');

db.serialize(() => {
  db.run(`ALTER TABLE reports ADD COLUMN verified_by INTEGER;`);
  db.run(`ALTER TABLE reports ADD COLUMN verified_pair_id INTEGER;`);
  console.log('verified columns added (if they did not exist)');
});

db.close();