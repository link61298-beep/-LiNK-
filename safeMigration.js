const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./database.db');

db.serialize(() => {
  db.all(`PRAGMA table_info(reports);`, [], (err, rows) => {
    if (err) return console.error(err);

    const colNames = rows.map(r => r.name);

    if (!colNames.includes('verified_by')) {
      db.run(`ALTER TABLE reports ADD COLUMN verified_by INTEGER;`, console.log);
    } else {
      console.log('verified_by already exists');
    }

    if (!colNames.includes('verified_pair_id')) {
      db.run(`ALTER TABLE reports ADD COLUMN verified_pair_id INTEGER;`, console.log);
    } else {
      console.log('verified_pair_id already exists');
    }
  });
});

db.close(() => console.log('Safe migration finished'));