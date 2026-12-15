import mongoose from 'mongoose';

const commentSchema = new mongoose.Schema({
  authorName: { type: String, required: true, trim: true },
  authorRole: { type: String, enum: ['team', 'client'], required: true },
  text: { type: String, required: true, trim: true },
  createdAt: { type: Date, default: Date.now },
});

const pinSchema = new mongoose.Schema(
  {
    designId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Design',
      required: true,
      index: true,
    },
    pinNumber: {
      type: Number,
      required: true,
    },
    x: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    y: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    elementId: {
      type: String,
      default: null,
    },
    elementLabel: {
      type: String,
      default: null,
    },
    status: {
      type: String,
      enum: ['open', 'resolved'],
      default: 'open',
    },
    createdByName: {
      type: String,
      required: true,
      trim: true,
    },
    createdByRole: {
      type: String,
      enum: ['team', 'client'],
      required: true,
    },
    comments: {
      type: [commentSchema],
      default: [],
    },
    resolvedBy: {
      type: String,
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// Guarantees two simultaneous pins can never share the same number on a design
pinSchema.index({ designId: 1, pinNumber: 1 }, { unique: true });

export const Pin = mongoose.model('Pin', pinSchema);