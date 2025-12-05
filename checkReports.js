const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./database.db');

db.all(`PRAGMA table_info(reports);`, [], (err, rows) => {
  if (err) console.error(err);
  else {
    console.log('Columns in reports table:');
    rows.forEach((r,i) => console.log(i, r.name));
  }
  db.close();
});