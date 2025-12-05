
require('dotenv').config();
const bcrypt = require('bcryptjs');
const { run, get } = require('../src/db/index'); 

(async () => {
  try {
    const NAME  = 'Main Admin';
    const EMAIL = 'mainadmin@link';   
    const PASS  = 'zarlaf';           

   
    await run(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        is_admin INTEGER DEFAULT 0
      )
    `);

    const existing = await get(`SELECT id FROM users WHERE email = ?`, [EMAIL]);
    const hash = bcrypt.hashSync(PASS, 10);

    if (existing) {
      await run(`UPDATE users SET name=?, password_hash=?, is_admin=1 WHERE email=?`,
        [NAME, hash, EMAIL]);
      console.log('✅ Main Admin updated:', EMAIL);
    } else {
      await run(`INSERT INTO users (name, email, password_hash, is_admin) VALUES (?, ?, ?, 1)`,
        [NAME, EMAIL, hash]);
      console.log('✅ Main Admin created:', EMAIL);
    }

    console.log('➡  Login with');
    console.log('   Email:', EMAIL);
    console.log('   Pass :', PASS);
  } catch (err) {
    console.error('❌ Error creating main admin:', err);
  } finally {
    process.exit(0);
  }
})();