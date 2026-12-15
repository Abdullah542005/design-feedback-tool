import express from 'express';
import mongoose from 'mongoose';
import {
  requireAuthenticatedTeamLink,
  requireReviewTeamRole,
  resolveReviewAccess,
} from '../middleware/reviewToken.js';
import { Design } from '../models/Design.js';
import { HistoryLog } from '../models/HistoryLog.js';
import { Pin } from '../models/Pin.js';
import {
  appendHistoryEntry,
  verifyDesignHistory,
} from '../services/historyChain.js';

const router = express.Router();

function sanitizeDesignForReview(design) {
  const obj = typeof design.toObject === 'function' ? design.toObject() : { ...design };
  delete obj.teamToken;
  delete obj.clientToken;
  return obj;
}

function resolveActorName(req, bodyName) {
  if (req.reviewRole === 'team' && req.teamUser) {
    return req.teamUser.name || req.teamUser.email;
  }
  return String(bodyName || '').trim();
}

// Load initial review workspace state
router.get('/:token', resolveReviewAccess, async (req, res, next) => {
  try {
    if (req.reviewRole === 'team' && !req.teamUser) {
      return res.json({
        role: 'team',
        requiresAuth: true,
        design: {
          _id: req.design._id,
          title: req.design.title,
        },
        pins: [],
        history: [],
      });
    }

    const [pins, history] = await Promise.all([
      Pin.find({ designId: req.design._id }).sort({ pinNumber: 1 }).lean(),
      HistoryLog.find({ designId: req.design._id }).sort({ seq: 1 }).lean(),
    ]);

    res.json({
      role: req.reviewRole,
      requiresAuth: false,
      user: req.teamUser
        ? {
            _id: req.teamUser._id,
            email: req.teamUser.email,
            name: req.teamUser.name,
            role: req.teamUser.role,
          }
        : null,
      design: sanitizeDesignForReview(req.design),
      pins,
      history,
    });
  } catch (err) {
    next(err);
  }
});

// Create a new pin (client link = typed name; team link = authenticated httpOnly JWT session)
router.post(
  '/:token/pins',
  resolveReviewAccess,
  requireAuthenticatedTeamLink,
  async (req, res, next) => {
    try {
      const x = Number(req.body?.x);
      const y = Number(req.body?.y);
      const commentText = String(req.body?.comment || '').trim();
      const actorName = resolveActorName(req, req.body?.actorName);
      const elementId = req.body?.elementId ? String(req.body.elementId) : null;
      const elementLabel = req.body?.elementLabel
        ? String(req.body.elementLabel).trim()
        : null;

      if (!Number.isFinite(x) || x < 0 || x > 100 || !Number.isFinite(y) || y < 0 || y > 100) {
        return res.status(400).json({ error: 'Valid percentage coordinates (0-100) are required' });
      }
      if (!commentText) {
        return res.status(400).json({ error: 'Initial comment is required' });
      }
      if (!actorName) {
        return res.status(400).json({ error: 'Display name is required' });
      }

      const session = await mongoose.startSession();
      let createdPin;
      let historyEntry;

      try {
        await session.withTransaction(async () => {
          const design = await Design.findById(req.design._id).session(session);
          if (!design) {
            throw Object.assign(new Error('Design not found'), { status: 404 });
          }

          const nextPinNumber = (design.pinCounter || 0) + 1;
          design.pinCounter = nextPinNumber;

          const [pin] = await Pin.create(
            [
              {
                designId: design._id,
                pinNumber: nextPinNumber,
                x,
                y,
                elementId,
                elementLabel,
                status: 'open',
                createdByName: actorName,
                createdByRole: req.reviewRole,
                comments: [
                  {
                    authorName: actorName,
                    authorRole: req.reviewRole,
                    text: commentText,
                  },
                ],
              },
            ],
            { session }
          );

          historyEntry = await appendHistoryEntry(
            {
              design,
              action: 'pin_added',
              actorName,
              actorRole: req.reviewRole,
              payload: {
                pinId: String(pin._id),
                pinNumber: nextPinNumber,
                x,
                y,
                elementLabel,
                comment: commentText,
              },
            },
            session
          );

          createdPin = pin;
        });
      } finally {
        await session.endSession();
      }

      const io = req.app.get('io');
      io?.to(`design:${req.design._id}`).emit('pin:created', {
        pin: createdPin,
        historyEntry,
      });

      res.status(201).json({ pin: createdPin });
    } catch (err) {
      next(err);
    }
  }
);

// Add a reply comment
router.post(
  '/:token/pins/:pinId/comments',
  resolveReviewAccess,
  requireAuthenticatedTeamLink,
  async (req, res, next) => {
    try {
      const { pinId } = req.params;
      const text = String(req.body?.text || '').trim();
      const actorName = resolveActorName(req, req.body?.actorName);

      if (!mongoose.isValidObjectId(pinId)) {
        return res.status(400).json({ error: 'Invalid pin ID' });
      }
      if (!text) {
        return res.status(400).json({ error: 'Comment text is required' });
      }
      if (!actorName) {
        return res.status(400).json({ error: 'Display name is required' });
      }

      const session = await mongoose.startSession();
      let addedComment;
      let historyEntry;

      try {
        await session.withTransaction(async () => {
          const design = await Design.findById(req.design._id).session(session);
          const pin = await Pin.findOne({
            _id: pinId,
            designId: design._id,
          }).session(session);

          if (!pin) {
            throw Object.assign(new Error('Pin not found'), { status: 404 });
          }

          pin.comments.push({
            authorName: actorName,
            authorRole: req.reviewRole,
            text,
          });
          await pin.save({ session });

          addedComment = pin.comments[pin.comments.length - 1];

          historyEntry = await appendHistoryEntry(
            {
              design,
              action: 'comment_added',
              actorName,
              actorRole: req.reviewRole,
              payload: {
                pinId: String(pin._id),
                pinNumber: pin.pinNumber,
                commentId: String(addedComment._id),
                text,
              },
            },
            session
          );
        });
      } finally {
        await session.endSession();
      }

      const io = req.app.get('io');
      io?.to(`design:${req.design._id}`).emit('pin:commented', {
        pinId,
        comment: addedComment,
        historyEntry,
      });

      res.status(201).json({ comment: addedComment });
    } catch (err) {
      next(err);
    }
  }
);

// Resolve a pin (SERVER-ENFORCED TEAM LINK + AUTHENTICATED TEAM MEMBER)
router.patch(
  '/:token/pins/:pinId/resolve',
  resolveReviewAccess,
  requireReviewTeamRole,
  async (req, res, next) => {
    try {
      const { pinId } = req.params;
      const actorName = resolveActorName(req, req.body?.actorName);

      if (!mongoose.isValidObjectId(pinId)) {
        return res.status(400).json({ error: 'Invalid pin ID' });
      }

      const session = await mongoose.startSession();
      let updatedPin;
      let historyEntry;

      try {
        await session.withTransaction(async () => {
          const design = await Design.findById(req.design._id).session(session);
          const pin = await Pin.findOne({
            _id: pinId,
            designId: design._id,
          }).session(session);

          if (!pin) {
            throw Object.assign(new Error('Pin not found'), { status: 404 });
          }
          if (pin.status === 'resolved') {
            throw Object.assign(new Error('Pin is already resolved'), { status: 400 });
          }

          pin.status = 'resolved';
          pin.resolvedBy = actorName;
          pin.resolvedAt = new Date();
          await pin.save({ session });

          historyEntry = await appendHistoryEntry(
            {
              design,
              action: 'pin_resolved',
              actorName,
              actorRole: 'team',
              payload: {
                pinId: String(pin._id),
                pinNumber: pin.pinNumber,
              },
            },
            session
          );

          updatedPin = pin;
        });
      } finally {
        await session.endSession();
      }

      const io = req.app.get('io');
      io?.to(`design:${req.design._id}`).emit('pin:resolved', {
        pin: updatedPin,
        historyEntry,
      });

      res.json({ pin: updatedPin });
    } catch (err) {
      next(err);
    }
  }
);

// Approve design (SERVER-ENFORCED TEAM LINK + AUTHENTICATED TEAM MEMBER + ZERO OPEN PINS)
router.post(
  '/:token/approve',
  resolveReviewAccess,
  requireReviewTeamRole,
  async (req, res, next) => {
    try {
      const actorName = resolveActorName(req, req.body?.actorName);

      const session = await mongoose.startSession();
      let approvedDesign;
      let historyEntry;

      try {
        await session.withTransaction(async () => {
          const design = await Design.findById(req.design._id).session(session);
          if (!design) {
            throw Object.assign(new Error('Design not found'), { status: 404 });
          }
          if (design.status === 'approved') {
            throw Object.assign(new Error('Design is already approved'), { status: 400 });
          }

          const openPinCount = await Pin.countDocuments({
            designId: design._id,
            status: 'open',
          }).session(session);

          if (openPinCount > 0) {
            throw Object.assign(
              new Error(
                `Cannot approve design while ${openPinCount} open pin(s) remain unresolved`
              ),
              { status: 400 }
            );
          }

          design.status = 'approved';

          historyEntry = await appendHistoryEntry(
            {
              design,
              action: 'design_approved',
              actorName,
              actorRole: 'team',
              payload: {
                status: 'approved',
              },
            },
            session
          );

          approvedDesign = design;
        });
      } finally {
        await session.endSession();
      }

      const sanitized = sanitizeDesignForReview(approvedDesign);
      const io = req.app.get('io');
      io?.to(`design:${req.design._id}`).emit('design:approved', {
        design: sanitized,
        historyEntry,
      });

      res.json({ design: sanitized });
    } catch (err) {
      next(err);
    }
  }
);

// Recompute and verify the SHA-256 tamper-evident history chain
router.get(
  '/:token/history/verify',
  resolveReviewAccess,
  requireAuthenticatedTeamLink,
  async (req, res, next) => {
    try {
      const result = await verifyDesignHistory(req.design);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
);

export default router;