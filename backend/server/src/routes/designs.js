import crypto from 'crypto';
import express from 'express';
import mongoose from 'mongoose';
import multer from 'multer';
import { uploadDesignBlob } from '../config/azureBlob.js';
import { requireTeamAuth } from '../middleware/auth.js';
import { Design } from '../models/Design.js';
import { Pin } from '../models/Pin.js';
import { detectUiElements } from '../services/elementDetector.js';
import { appendHistoryEntry, GENESIS_HASH } from '../services/historyChain.js';
import { requireLeadAuth} from '../middleware/auth.js';
const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB limit
  fileFilter: (req, file, cb) => {
    const allowed = ['image/png', 'image/jpeg', 'image/webp'];
    if (!allowed.includes(file.mimetype)) {
      return cb(new Error('Only PNG, JPEG, and WebP images are supported'));
    }
    cb(null, true);
  },
});

// List all designs for the team dashboard with pin status counts
router.get('/', requireTeamAuth, requireLeadAuth, async (req, res, next) => {
  try {
    const [designs, pinStats] = await Promise.all([
      Design.find().sort({ createdAt: -1 }).lean(),
      Pin.aggregate([
        {
          $group: {
            _id: { designId: '$designId', status: '$status' },
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    const countsMap = new Map();
    for (const row of pinStats) {
      const key = String(row._id.designId);
      const current = countsMap.get(key) || { open: 0, resolved: 0 };
      if (row._id.status === 'open') current.open = row.count;
      if (row._id.status === 'resolved') current.resolved = row.count;
      countsMap.set(key, current);
    }

    const enriched = designs.map((d) => {
      const counts = countsMap.get(String(d._id)) || { open: 0, resolved: 0 };
      return {
        ...d,
        openPinCount: counts.open,
        resolvedPinCount: counts.resolved,
      };
    });

    res.json({ designs: enriched });
  } catch (err) {
    next(err);
  }
});

// Upload a new design, store in Azure Blob, run one-time Gemini UI detection
router.post(
  '/',
  requireTeamAuth,
  requireLeadAuth,
  upload.single('image'),
  async (req, res, next) => {
    try {
      const title = String(req.body?.title || '').trim();
      if (!title) {
        return res.status(400).json({ error: 'Design title is required' });
      }
      if (!req.file) {
        return res.status(400).json({ error: 'Design image file is required' });
      }

      // Run Azure upload and one-time Gemini UI bounding-box detection in parallel
      const [{ imageUrl, blobName }, elements] = await Promise.all([
        uploadDesignBlob(
          req.file.buffer,
          req.file.originalname,
          req.file.mimetype
        ),
        detectUiElements(req.file.buffer, req.file.mimetype),
      ]);

      const teamToken = crypto.randomBytes(24).toString('hex');
      const clientToken = crypto.randomBytes(24).toString('hex');

      const session = await mongoose.startSession();
      let createdDesign;

      try {
        await session.withTransaction(async () => {
          const [design] = await Design.create(
            [
              {
                title,
                imageUrl,
                blobName,
                teamToken,
                clientToken,
                status: 'in_review',
                pinCounter: 0,
                historySeq: 0,
                lastHistoryHash: GENESIS_HASH,
                elements,
                createdBy: req.user._id,
              },
            ],
            { session }
          );

          await appendHistoryEntry(
            {
              design,
              action: 'design_uploaded',
              actorName: req.user.name || req.user.email,
              actorRole: 'team',
              payload: {
                title,
                detectedElementCount: elements.length,
              },
            },
            session
          );

          createdDesign = design;
        });
      } finally {
        await session.endSession();
      }

      res.status(201).json({
        design: {
          ...createdDesign.toObject(),
          openPinCount: 0,
          resolvedPinCount: 0,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;