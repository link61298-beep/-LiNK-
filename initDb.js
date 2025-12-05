const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./database.db');

db.serialize(() => {

  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      name TEXT,
      password TEXT
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      item_name TEXT,
      category TEXT,
      description TEXT,
      location TEXT,
      status TEXT,         -- lost or found
      image_path TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      verified_at TEXT,
      verified_by INTEGER,
      verified_pair_id INTEGER,
      FOREIGN KEY(user_id) REFERENCES users(id)
    )
  `);

  console.log('Tables created successfully!');
});

db.close();