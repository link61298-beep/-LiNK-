
const express = require('express');
const router = express.Router();
const db = require('../db');
const bcrypt = require('bcryptjs'); 

const dbRun = (sql, params=[]) => new Promise((resolve, reject) => {
  db.run(sql, params, function(err) {
    if (err) reject(err);
    else resolve(this); 
  });
});

const dbGet = (sql, params=[]) => new Promise((resolve, reject) => {
  db.get(sql, params, (err, row) => {
    if (err) reject(err);
    else resolve(row);
  });
});
const get = async (sql, params = []) => {
  return (await db.all(sql, params))[0];
};

const run = async (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) return reject(err);
      resolve(this); 
    });
  });
};


function ensureLoggedIn(req, res, next) {
  if (req.session && req.session.user) return next();
  return res.redirect('/login'); 
}



const one = async (sql, params = []) => (await db.all(sql, params))[0];

router.get('/dashboard', async (req, res) => {
  try {
 

const totals = (await db.all(`
  SELECT
    COUNT(*) AS total,
    SUM(CASE WHEN verified_at IS NOT NULL THEN 1 ELSE 0 END) AS verified_items
  FROM reports;
`))[0] || { total:0, verified_items:0 };

const solved = Math.floor(totals.verified_items / 2); 
const pending = totals.total - solved * 2;


    const verified = [];

    res.render('admin/dashboard', {
      title: 'Admin Dashboard',
      user: req.session.user || { name: 'Admin' },
      totals,
      verified,
      adminMode: true
    });
  } catch (e) {
    console.error('admin/dashboard error:', e);
    res.status(500).send('Admin dashboard error');
  }
});






const exec = (sql, params = []) => (db.run ? db.run(sql, params) : db.all(sql, params)); 


function isMainAdmin(user) {
  if (!user) return false;

  if (user.is_main_admin) return true;
  if (process.env.MAIN_ADMIN_EMAIL && user.email) {
    return user.email.toLowerCase() === process.env.MAIN_ADMIN_EMAIL.toLowerCase();
  }
 
  return !!user.is_admin && !!user.is_owner; 
}

async function fetchMainAdminEmail() {
  const row = await one(`SELECT email FROM users WHERE is_admin = 1 ORDER BY id ASC LIMIT 1;`);
  return row?.email || null;
}

function canEditUser(actor, target) {
  if (!actor) return false;
  if (isMainAdmin(actor)) return true;              
  if (actor.id === target.id) return true;      
  return false;
}
function canEditRole(actor, target) {
  if (!actor) return false;
  return isMainAdmin(actor);                       
}
function canDeleteUser(actor, target, mainEmail) {
  if (!actor) return false;
  if (!isMainAdmin(actor)) return false;            
  if (target.email && mainEmail && target.email.toLowerCase() === mainEmail.toLowerCase()) return false; 
  if (actor.id === target.id) return false;        
  return true;
}


router.get('/users', async (req, res) => {
  try {
    const actor = req.session.user;
    if (!actor || !actor.is_admin) return res.redirect('/');

    const users = await db.all(`
      SELECT id, name, email, COALESCE(is_admin,0) as is_admin
      FROM users
      ORDER BY id DESC;
    `);

    const mainEmail = await fetchMainAdminEmail();

    res.render('admin/users', {
      user: actor,
      users,
      mainEmail,
      adminMode: true,   
      title: 'Manage Users'
    });
  } catch (e) {
    console.error('admin/users error:', e);
    res.status(500).send('Manage users error');
  }
});


router.get('/users', async (req, res) => {
  const me = req.session.user;
  const users = await db.all(
    'SELECT id, name, email, is_admin FROM users ORDER BY id ASC'
  );
  res.render('admin/users', { user: me, users });
});


router.get('/users/:id', async (req, res) => {
  const me = req.session.user;
  const id = Number(req.params.id);

  const target = (await db.all(
    'SELECT id, name, email, is_admin FROM users WHERE id = ?',
    [id]
  ))[0];

  if (!target) return res.status(404).send('User not found');

  const isMain = me && me.id === 1;
  const canEdit = isMain || (me && me.id === id);
  if (!canEdit) return res.status(403).send('Forbidden');

  res.render('admin/user-edit', { user: me, target, isMain });
});


router.post('/users/:id', async (req, res) => {
  const me = req.session.user;
  const id = Number(req.params.id);
  const isMain = me && me.id === 1;

  const current = (await db.all(
    'SELECT id, is_admin FROM users WHERE id = ?',
    [id]
  ))[0];
  if (!current) return res.status(404).send('User not found');

  const canEdit = isMain || (me && me.id === id);
  if (!canEdit) return res.status(403).send('Forbidden');

  const { name, email, role } = req.body;
  const nextIsAdmin = isMain ? (role === 'Admin' ? 1 : 0) : current.is_admin;

  await db.run(
    'UPDATE users SET name = ?, email = ?, is_admin = ? WHERE id = ?',
    [name, email, nextIsAdmin, id]
  );

 
  if (me && me.id === id) {
    req.session.user = (await db.all(
      'SELECT id, name, email, is_admin FROM users WHERE id = ?',
      [id]
    ))[0];
  }

  res.redirect('/admin/users');
});


router.post('/users/:id/delete', async (req, res) => {
  const me = req.session.user;
  const id = Number(req.params.id);
  if (!(me && me.id === 1)) return res.status(403).send('Forbidden');
  if (id === 1) return res.status(400).send('Main Admin cannot be deleted');
  await db.run('DELETE FROM users WHERE id = ?', [id]);
  res.redirect('/admin/users');
});


router.get('/listings', async (req, res) => {
  try {

    const q = (req.query.q || '').trim().toLowerCase();
    const only = (req.query.only || 'all').toLowerCase(); 

    let where = [];
    let args  = [];

    if (only === 'lost' || only === 'found') {
      where.push("LOWER(COALESCE(r.status, '')) = ?");
      args.push(only);
    }
    if (q) {
      where.push("(LOWER(COALESCE(r.item_name,'')) LIKE ? OR LOWER(COALESCE(r.description,'')) LIKE ? OR LOWER(COALESCE(u.email,'')) LIKE ?)");
      args.push(`%${q}%`, `%${q}%`, `%${q}%)`);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

    

    const rows = await db.all(`
      SELECT
  r.id,
  r.item_name,
  r.category,
  r.description,
  r.location,
  r.status,
  r.datetime AS created_at,
  r.image_path,
  r.contact AS email
FROM reports r
LEFT JOIN users u ON u.id = r.user_id
      ${whereSql}
      ORDER BY r.id DESC
      LIMIT 500;
    `, args);

    res.render('admin/listings', {
      user: req.session.user || { name: 'Admin' },
      active: 'listings',
      items: rows,
      q,
      only
    });
  } catch (e) {
    console.error('admin/listings error:', e);
    res.status(500).send('Admin listings error');
  }
});


router.post('/listings/verify', async (req, res) => {
  try {
    const me = req.session.user;
    if (!me) return res.status(401).json({ ok:false, error:'unauthorized' });

    const ids = Array.isArray(req.body.ids) ? req.body.ids.map(n=>parseInt(n,10)).filter(Boolean) : [];
    if (ids.length !== 2 || ids[0] === ids[1]) {
      return res.status(400).json({ ok:false, error:'pick two distinct rows' });
    }


    const two = await db.all(
      `SELECT id, status FROM reports WHERE id IN (?,?)`,
      [ids[0], ids[1]]
    );
    if (two.length !== 2) return res.status(400).json({ ok:false, error:'rows not found' });

    const s = two.map(r => (r.status||'').toLowerCase());
    const hasLost  = s.includes('lost');
    const hasFound = s.includes('found');
    if (!(hasLost && hasFound)) {
      return res.status(400).json({ ok:false, error:'must be one lost and one found' });
    }

 
    const pairId = Math.min(ids[0], ids[1]);

    

    return res.json({ ok:true });
  } catch (e) {
    console.error('verify error:', e);
    res.status(500).json({ ok:false, error:'server' });
  }
});


router.post('/listings/:id/delete', async (req, res) => {
  try {
    const id = parseInt(req.params.id,10);
    await db.run(`DELETE FROM reports WHERE id=?`, [id]);
    res.redirect('/admin/listings');
  } catch (e) {
    console.error('delete listing error:', e);
    res.status(500).send('delete error');
  }
});


router.get('/settings', ensureLoggedIn, async (req, res) => {
  res.render('admin/settings', {
    title: 'Settings',
    user: req.session.user,
    adminMode: true,
    message: 'Password updated',
    type: 'success'
  });
});


router.post('/settings/email', ensureLoggedIn, async (req, res) => {
  const newEmail = (req.body.email || '').trim();
  if (!newEmail) return res.status(400).send('Email is required');

  try {
 
    const exists = await get('SELECT id FROM users WHERE email = ? AND id != ?', [newEmail, req.session.user.id]);
    if (exists) return res.status(400).send('Email already taken');

    await run('UPDATE users SET email = ? WHERE id = ?', [newEmail, req.session.user.id]);
    req.session.user.email = newEmail;
    res.redirect('/admin/settings');
  } catch (err) {
    console.error(err);
    res.status(500).send('Server error');
  }
});


router.post('/settings/password', ensureLoggedIn, async (req, res) => {
    const { current, new: newPass, confirm } = req.body;

    if (!current || !newPass || !confirm) {
        return res.json({ ok:false, message:'All fields are required.' });
    }

    if (newPass !== confirm) {
        return res.json({ ok:false, message:'New passwords do not match.' });
    }

    try {
        const user = await get('SELECT * FROM users WHERE id = ?', [req.session.user.id]);
        if (!user) return res.json({ ok:false, message:'User not found.' });

        const match = await bcrypt.compare(current, user.password_hash);
        if (!match) return res.json({ ok:false, message:'Current password is incorrect.' });

        const hashed = await bcrypt.hash(newPass, 10);
        await run('UPDATE users SET password_hash = ? WHERE id = ?', [hashed, req.session.user.id]);

        return res.json({ ok:true, message:'Password updated successfully!' });
    } catch(err) {
        console.error('Password change error:', err);
        return res.json({ ok:false, message:'Server error.' });
    }
});

// CHANGE PASSWORD ROUTE
router.post('/change-password', async (req, res) => {
    try {
        const userId = req.session.user ? req.session.user.id : null;

        if (!userId) {
            return res.redirect('/login');
        }

        const { currentPassword, newPassword, confirmPassword } = req.body;

        // Check empty
        if (!currentPassword || !newPassword || !confirmPassword) {
            return res.render('admin/settings', {
                user: req.session.user,
                error: "Please fill out all fields.",
                success: null
            });
        }

        // Match new + confirm
        if (newPassword !== confirmPassword) {
            return res.render('admin/settings', {
                user: req.session.user,
                error: "New password and Confirm password do not match.",
                success: null
            });
        }

        const user = await User.findById(userId);

        if (!user) {
            return res.render('admin/settings', {
                user: req.session.user,
                error: "User not found.",
                success: null
            });
        }

        // Compare old password
        const isMatch = await bcrypt.compare(currentPassword, user.password);
        if (!isMatch) {
            return res.render('admin/settings', {
                user: req.session.user,
                error: "Current password is incorrect.",
                success: null
            });
        }

        // Hash new password
        const hashed = await bcrypt.hash(newPassword, 10);
        user.password = hashed;
        await user.save();

        return res.render('admin/settings', {
            user: req.session.user,
            error: null,
            success: "Password updated successfully!"
        });

    } catch (err) {
        console.error(err);
        return res.render('admin/settings', {
            user: req.session.user,
            error: "An error occurred. Please try again.",
            success: null
        });
    }
});

module.exports = router;