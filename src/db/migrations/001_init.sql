CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  is_admin INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  item_name TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT,
  datetime TEXT NOT NULL,
  location TEXT NOT NULL,
  status TEXT CHECK(status IN ('lost','found')) NOT NULL,
  contact TEXT NOT NULL,
  image_path TEXT,
  user_id INTEGER,
  FOREIGN KEY (user_id) REFERENCES users(id)
);