const path = require('path');
const fs = require('fs');                       
const express = require('express');
const expressLayouts = require('express-ejs-layouts');
const methodOverride = require('method-override');
const bcrypt = require('bcryptjs');
const session = require('express-session');
const adminRouter = require('./src/routes/admin');




const multer = require('multer');              


const app = express();

app.use(express.urlencoded({ extended: true }));
app.use(express.json());


app.use('/uploads', express.static(path.join(__dirname, 'public/uploads')));



app.use(methodOverride('_method'));

app.use(
  session({
    secret: 'supersecret_link_app', 
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 1000 * 60 * 60 * 4 }, 
  })
);

const adminRoutes = require("./src/routes/admin");
app.use("/admin", adminRoutes);





app.use((req, res, next) => {
  res.locals.user = req.session.user || null;
  next();
});



function requireLogin(req, res, next) {
  if (!req.session.user) {
    const nextUrl = encodeURIComponent(req.originalUrl || '/');
    return res.redirect(`/login?next=${nextUrl}`);
  }
  next();
}


app.use('/admin', (req, res, next) => { res.locals.adminMode = true; next(); });

app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use(
  '/admin',
  (req, res, next) => { res.locals.adminMode = true; next(); }, 
  adminRouter                                       
);

app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'ejs');


app.use(expressLayouts);
app.set('layout', 'layouts/main'); 



app.use((req, res, next) => {
  res.locals.user = req.session && req.session.user ? req.session.user : null;
  res.locals.isAdminArea = req.path.startsWith('/admin');
  next();
});


(async () => {
  const { run } = require('./src/db');  
  try {
    await run(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        is_admin INTEGER DEFAULT 0
      );
    `);

    await run(`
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
        user_id INTEGER
      );
    `);

    console.log('✅ DB ready (users, reports).');
  } catch (e) {
    console.error('❌ DB init error:', e);
  }
})();



app.get('/', (req, res) => {
  res.render('index', { title: 'LiNK — Lost Item Tracker System' });
});

const uploadsDir = path.join(__dirname, 'public/uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadsDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '');
      cb(null, Date.now() + '-' + Math.random().toString(36).slice(2) + ext);
    }
  })
});

app.get('/report', requireLogin, (req, res) => {
  res.render('report', { title: 'Report Item — LiNK' });
});

app.post('/report', upload.single('image'), async (req, res) => {
  try {
    console.log('REQ.BODY:', req.body);
    console.log('REQ.FILE:', req.file);

    const item_name   = (req.body.item_name || '').trim();
    const category    = (req.body.category || '').trim();
    const description = (req.body.description || '').trim();
    const date_time   = (req.body.date_time || '').trim();   
    const location    = (req.body.location || '').trim();
    const statusRaw   = (req.body.status || '').trim();
    const contact     = (req.body.contact || '').trim();
    

    if (!item_name || !category || !date_time || !location || !statusRaw || !contact) {
      console.error('Missing required fields:', { item_name, category, date_time, location, statusRaw, contact });
      return res.status(400).send('Missing required fields');
    }

    const allowed = ['Lost', 'Found'];
    if (!allowed.includes(statusRaw)) {
      console.error('Invalid status value:', statusRaw);
      return res.status(400).send("Status must be 'Lost' or 'Found'");
    }

    const image_path = req.file ? `/uploads/${req.file.filename}` : null;

    const userId = (req.session && req.session.user && req.session.user.id) || null;

    const sql = `
      INSERT INTO reports
        (item_name, category, description, datetime, location, status, contact, image_path, user_id)
      VALUES
        (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    const params = [
      item_name,
      category,
      description,
      date_time,  
      location,
      statusRaw,   
      contact,
      image_path,
      userId
    ];
    console.log('INSERT SQL params:', params);

    await run(sql, params);

    return res.redirect('/view');
  } catch (err) {
    console.error('Report submit error -> name:', err.name);
    console.error('Report submit error -> code:', err.code);
    console.error('Report submit error -> message:', err.message);
    console.error('Report submit error -> stack:', err.stack);
    return res.status(500).send('Error submitting report: ' + (err.message || ''));
  }
});



app.get('/view', async (req, res) => {
  const q        = (req.query.q || '').trim();
  const category = (req.query.category || '').trim();
  const status   = (req.query.status || '').trim();

  let sql = `SELECT item_name, category, description, datetime, location, status, contact, image_path
             FROM reports WHERE 1=1`;
  const params = [];

  if (q)        { sql += ` AND item_name LIKE ? `; params.push(`%${q}%`); }
  if (category) { sql += ` AND category = ? `;     params.push(category); }
  if (status)   { sql += ` AND status = ? `;       params.push(status); }

  sql += ` ORDER BY datetime DESC`;

  const items = await all(sql, params).catch(() => []);
res.render('view', {
  title: 'View Items – LiNK',
  items,
  filters: { q, category, status }
});
});

app.get('/logout', (req, res) => {
  req.session?.destroy(() => {
    res.clearCookie('connect.sid');   
    res.redirect('/');                
  });
});

app.get('/login', (req, res) =>
  res.render('login', { title: 'Login — LiNK', error: null, next: req.query.next || '' })
);
app.get('/signup', (req, res) => res.render('signup', { title: 'Sign Up — LiNK', error: null }));

app.post('/signup', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).render('signup', { title: 'Sign Up — LiNK', error: 'All fields are required.' });
    }

    const exists = await get('SELECT id FROM users WHERE email = ?', [email]);
    if (exists) {
      return res.status(400).render('signup', { title: 'Sign Up — LiNK', error: 'Email already registered.' });
    }

    const hash = bcrypt.hashSync(password, 10);
    const result = await run(
      'INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)',
      [name, email, hash]
    );

req.session.user = { id: result.lastID, name, email, is_admin: 0 };
return res.redirect('/'); 
  } catch (err) {
    console.error(err);
    res.status(500).render('signup', { title: 'Sign Up — LiNK', error: 'Server error' });
  }
});

app.post('/login', async (req, res) => {
  const { email, password, next: nextFromBody } = req.body;

  const user = await get('SELECT * FROM users WHERE email = ?', [email]);
  if (!user) {
    return res.status(401).render('login', { title: 'Login — LiNK', error: 'Invalid email or password.', next: nextFromBody || '' });
  }

  const ok = bcrypt.compareSync(password, user.password_hash);
  if (!ok) {
    return res.status(401).render('login', { title: 'Login — LiNK', error: 'Invalid email or password.', next: nextFromBody || '' });
  }

  req.session.user = { id: user.id, name: user.name, email: user.email, is_admin: !!user.is_admin };

  const fallback = user.is_admin ? '/admin/users' : '/users';
  const nextUrl = nextFromBody && nextFromBody.trim() ? nextFromBody : fallback;
  res.redirect(nextUrl);
});







app.get('/dashboard', requireLogin, (req, res) => {
  return res.redirect('/');
});


const { all, get, run } = require('./src/db'); 

function ensureLoggedIn(req, res, next) {
  if (req.session && req.session.user) return next();
  return res.redirect('/login');
}

function ensureAdmin(req, res, next) {
  if (!req.session.user || !req.session.user.is_admin) {
    return res.redirect('/login'); 
  }
  return next();
}



const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`));