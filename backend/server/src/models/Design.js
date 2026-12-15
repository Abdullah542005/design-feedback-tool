import mongoose from 'mongoose';

const elementSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    label: { type: String, required: true },
    elementType: { type: String, default: 'ui-element' },
    x: { type: Number, required: true },
    y: { type: Number, required: true },
    w: { type: Number, required: true },
    h: { type: Number, required: true },
  },
  { _id: false }
);

const designSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    imageUrl: {
      type: String,
      required: true,
    },
    blobName: {
      type: String,
      required: true,
    },
    teamToken: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    clientToken: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['in_review', 'approved'],
      default: 'in_review',
    },
    pinCounter: {
      type: Number,
      default: 0,
    },
    historySeq: {
      type: Number,
      default: 0,
    },
    lastHistoryHash: {
      type: String,
      default: '0'.repeat(64),
    },
    elements: {
      type: [elementSchema],
      default: [],
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

export const Design = mongoose.model('Design', designSchema);