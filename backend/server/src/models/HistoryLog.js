import mongoose from 'mongoose';

const historyLogSchema = new mongoose.Schema({
  designId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Design',
    required: true,
    index: true,
  },
  seq: {
    type: Number,
    required: true,
  },
  action: {
    type: String,
    enum: [
      'design_uploaded',
      'pin_added',
      'comment_added',
      'pin_resolved',
      'design_approved',
    ],
    required: true,
  },
  actorName: {
    type: String,
    required: true,
    trim: true,
  },
  actorRole: {
    type: String,
    enum: ['team', 'client'],
    required: true,
  },
  payload: {
    type: mongoose.Schema.Types.Mixed,
    default: {},
  },
  prevHash: {
    type: String,
    required: true,
  },
  hash: {
    type: String,
    required: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
    immutable: true,
  },
});

historyLogSchema.index({ designId: 1, seq: 1 }, { unique: true });

export const HistoryLog = mongoose.model('HistoryLog', historyLogSchema);