const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db'); 
const router = express.Router();


router.get('/login', (req, res) => {
  if (req.session.user) {
    return res.redirect(req.session.user.is_admin ? '/admin/listings' : '/listings');
  }
  res.render('login', { title: 'Login' });
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await db.get('SELECT id, name, email, password, is_admin FROM users WHERE email = ?', [email]);
    if (!user) return res.render('login', { title: 'Login', error: 'Invalid credentials' });

    const ok = await bcrypt.compare(password, user.password);
    if (!ok) return res.render('login', { title: 'Login', error: 'Invalid credentials' });

 
    req.session.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      is_admin: !!user.is_admin
    };


    req.session.save(() => {
      res.redirect(req.session.user.is_admin ? '/admin/listings' : '/listings');
    });
  } catch (e) {
    console.error('login error', e);
    res.status(500).render('login', { title: 'Login', error: 'Server error' });
  
  }
});

router.get('/logout', (req, res) => {
  req.session.destroy(() => res.redirect('/'));
});

module.exports = router;