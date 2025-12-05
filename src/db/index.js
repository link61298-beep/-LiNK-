
const path = require('path');
const sqlite3 = require('sqlite3').verbose();


const DB_FILE = path.join(__dirname, 'data.sqlite');
const db = new sqlite3.Database(DB_FILE);

db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS reports (
      user_id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_name   TEXT NOT NULL,
      category    TEXT NOT NULL,
      description TEXT,
      datetime    TEXT NOT NULL,
      location    TEXT NOT NULL,
      status      TEXT NOT NULL CHECK (status IN ('Lost','Found')),
      contact     TEXT NOT NULL,
      image_path  TEXT,
      created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);
});



const run = (sql, params = []) =>
  new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) return reject(err);
      resolve({ id: this.lastID, changes: this.changes });
    });
  });

const get = (sql, params = []) =>
  new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => (err ? reject(err) : resolve(row)));
  });

const all = (sql, params = []) =>
  new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => (err ? reject(err) : resolve(rows)));
  });

module.exports = { db, run, get, all, DB_FILE };