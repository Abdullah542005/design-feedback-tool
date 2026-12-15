import crypto from 'crypto';
import express from 'express';
import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { requireLeadAuth, requireTeamAuth } from '../middleware/auth.js';
import { sendTeamCredentialsEmail } from '../services/mailer.js';

const router = express.Router();

router.get('/', requireTeamAuth, requireLeadAuth, async (req, res, next) => {
  try {
    const members = await User.find()
      .select('_id email name role createdAt')
      .sort({ createdAt: 1 })
      .lean();
    res.json({ members });
  } catch (err) {
    next(err);
  }
});

// Lead adds a team member email -> server generates unique password and emails it
router.post('/', requireTeamAuth, requireLeadAuth, async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!email || !email.includes('@')) {
      return res.status(400).json({ error: 'Valid email address is required' });
    }

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({ error: 'Email is already on the team list' });
    }

    const uniquePassword = crypto.randomBytes(6).toString('base64url'); // 8-char URL-safe secret
    const passwordHash = await bcrypt.hash(uniquePassword, 12);

    const member = await User.create({
      email,
      name: email.split('@')[0],
      role: 'team',
      passwordHash,
    });

    try {
      await sendTeamCredentialsEmail({
        toEmail: email,
        password: uniquePassword,
      });
    } catch (mailErr) {
      await member.deleteOne();
      return res.status(502).json({
        error: `Failed to send credentials email: ${mailErr.message}`,
      });
    }

    res.status(201).json({
      member: {
        _id: member._id,
        email: member.email,
        role: member.role,
      },
      message: `Unique password sent to ${email}`,
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireTeamAuth, requireLeadAuth, async (req, res, next) => {
  try {
    const target = await User.findById(req.params.id);
    if (!target) {
      return res.status(404).json({ error: 'Team member not found' });
    }
    if (target.role === 'lead') {
      return res.status(400).json({ error: 'Cannot remove the Team Lead account' });
    }

    await target.deleteOne();
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;