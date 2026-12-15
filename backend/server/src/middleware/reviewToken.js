import { Design } from '../models/Design.js';
import { readSessionUser } from './auth.js';

export async function resolveReviewAccess(req, res, next) {
  try {
    const { token } = req.params;
    if (!token || typeof token !== 'string') {
      return res.status(400).json({ error: 'Review token is required' });
    }

    const design = await Design.findOne({
      $or: [{ teamToken: token }, { clientToken: token }],
    });

    if (!design) {
      return res.status(404).json({ error: 'Invalid or unknown review link' });
    }

    req.design = design;
    req.reviewRole = design.teamToken === token ? 'team' : 'client';

    if (req.reviewRole === 'team') {
      req.teamUser = await readSessionUser(req);
    }

    next();
  } catch (err) {
    next(err);
  }
}

export function requireAuthenticatedTeamLink(req, res, next) {
  if (req.reviewRole === 'team' && !req.teamUser) {
    return res.status(401).json({
      error: 'Team member sign-in required for this link',
    });
  }
  next();
}

export function requireReviewTeamRole(req, res, next) {
  if (req.reviewRole !== 'team') {
    return res.status(403).json({
      error: 'Forbidden: client links cannot resolve pins or approve designs',
    });
  }
  if (!req.teamUser) {
    return res.status(401).json({
      error: 'Team member sign-in required for this action',
    });
  }
  next();
}