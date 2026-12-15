import express from 'express';
import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import {
  clearSessionCookie,
  requireLeadAuth,
  requireTeamAuth,
  setSessionCookie,
  signSessionToken,
} from '../middleware/auth.js';

const router = express.Router();

// Email + Password login (stores JWT in httpOnly cookie)
// loginType: 'dashboard' (Lead only) | 'review' (Lead or invited Team Member)
router.post('/login', async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const loginType = req.body?.loginType === 'review' ? 'review' : 'dashboard';

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const user = await User.findOne({ email });
    if (!user || !user.passwordHash) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    if (loginType === 'dashboard' && user.role !== 'lead') {
      return res.status(403).json({
        error: 'Team members can only log in via a shared Team Review Link',
      });
    }

    const token = signSessionToken(user);
    setSessionCookie(res, token);

    return res.json({
      user: {
        _id: user._id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Dashboard session check (Lead only)
router.get('/me', requireTeamAuth, requireLeadAuth, (req, res) => {
  res.json({
    user: {
      _id: req.user._id,
      email: req.user.email,
      name: req.user.name,
      role: req.user.role,
    },
  });
});

router.post('/logout', (req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

export default router;