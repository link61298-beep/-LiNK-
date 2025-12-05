
const fs = require('fs');
const path = require('path');
const { run } = require('./index');

(async () => {
  try {
    const sqlPath = path.join(__dirname, 'migrations', '001_init.sql');
    const sql = fs.readFileSync(sqlPath, 'utf8');
    await run(sql);
    console.log('✅ Migration complete');
    process.exit(0);
  } catch (e) {
    console.error('❌ Migration failed:', e.message);
    process.exit(1);
  }
})();
