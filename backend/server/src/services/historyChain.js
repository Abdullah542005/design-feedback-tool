import crypto from 'crypto';
import { HistoryLog } from '../models/HistoryLog.js';

export const GENESIS_HASH = '0'.repeat(64);

function canonicalize(value) {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(canonicalize);
  if (typeof value === 'object') {
    const sorted = {};
    for (const key of Object.keys(value).sort()) {
      sorted[key] = canonicalize(value[key]);
    }
    return sorted;
  }
  return value;
}

export function computeEntryHash({
  designId,
  seq,
  action,
  actorName,
  actorRole,
  payload,
  prevHash,
  createdAt,
}) {
  const canonicalRecord = JSON.stringify({
    designId: String(designId),
    seq,
    action,
    actorName,
    actorRole,
    payload: canonicalize(payload || {}),
    prevHash,
    createdAt: new Date(createdAt).toISOString(),
  });

  return crypto.createHash('sha256').update(canonicalRecord).digest('hex');
}

/**
 * Appends a new entry inside an active Mongoose session/transaction
 * and updates design.historySeq + design.lastHistoryHash atomically.
 */
export async function appendHistoryEntry(
  { design, action, actorName, actorRole, payload = {} },
  session
) {
  const nextSeq = (design.historySeq || 0) + 1;
  const prevHash = design.lastHistoryHash || GENESIS_HASH;
  const createdAt = new Date();

  const hash = computeEntryHash({
    designId: design._id,
    seq: nextSeq,
    action,
    actorName,
    actorRole,
    payload,
    prevHash,
    createdAt,
  });

  const [entry] = await HistoryLog.create(
    [
      {
        designId: design._id,
        seq: nextSeq,
        action,
        actorName,
        actorRole,
        payload,
        prevHash,
        hash,
        createdAt,
      },
    ],
    { session }
  );

  design.historySeq = nextSeq;
  design.lastHistoryHash = hash;
  await design.save({ session });

  return entry;
}

/**
 * Recomputes the entire SHA-256 chain from seq #1 to the latest entry.
 */
export async function verifyDesignHistory(design) {
  const entries = await HistoryLog.find({ designId: design._id })
    .sort({ seq: 1 })
    .lean();

  let expectedPrevHash = GENESIS_HASH;

  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i];
    const expectedSeq = i + 1;

    if (entry.seq !== expectedSeq) {
      return {
        valid: false,
        checkedCount: i,
        brokenAtSeq: entry.seq,
        reason: `Missing or out-of-order entry (expected #${expectedSeq}, found #${entry.seq}).`,
      };
    }

    if (entry.prevHash !== expectedPrevHash) {
      return {
        valid: false,
        checkedCount: i,
        brokenAtSeq: entry.seq,
        reason: 'Previous hash pointer does not match prior record.',
      };
    }

    const recomputedHash = computeEntryHash({
      designId: entry.designId,
      seq: entry.seq,
      action: entry.action,
      actorName: entry.actorName,
      actorRole: entry.actorRole,
      payload: entry.payload,
      prevHash: entry.prevHash,
      createdAt: entry.createdAt,
    });

    if (recomputedHash !== entry.hash) {
      return {
        valid: false,
        checkedCount: i,
        brokenAtSeq: entry.seq,
        reason: 'Record payload or metadata was modified after creation.',
      };
    }

    expectedPrevHash = entry.hash;
  }

  if (
    entries.length > 0 &&
    design.lastHistoryHash &&
    design.lastHistoryHash !== expectedPrevHash
  ) {
    return {
      valid: false,
      checkedCount: entries.length,
      brokenAtSeq: entries.length,
      reason: 'Latest design hash head does not match final history entry.',
    };
  }

  return {
    valid: true,
    checkedCount: entries.length,
  };
}