/**
 * Persistence of request logs in MongoDB, plus log queries.
 */
const mongoose = require('mongoose');
const RequestLog = require('../models/RequestLog');
const AppError = require('../utils/AppError');
const { isDbConnected } = require('../config/db');

function assertDb() {
  if (!isDbConnected()) {
    throw new AppError('Database is not connected. Make sure MongoDB is running and MONGODB_URI is correct.', 503, 'DB_UNAVAILABLE');
  }
}

/**
 * Save a log entry. NEVER throws: a logging failure must not turn a
 * successful generation into a failed one. Returns { saved, error }.
 */
async function saveLog(entry) {
  try {
    if (!isDbConnected()) throw new Error('MongoDB is not connected');
    await RequestLog.create(entry);
    return { saved: true, error: null };
  } catch (err) {
    console.error(`[log] Failed to save request log ${entry.requestId}: ${err.message}`);
    return { saved: false, error: err.message };
  }
}

async function getLogs({ page, limit, model, status }) {
  assertDb();
  const filter = {};
  if (model) filter.modelName = model;
  if (status) filter.status = status;

  const [logs, total] = await Promise.all([
    RequestLog.find(filter)
      .select('-response -ollamaMetrics -__v') // keep the list response light
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    RequestLog.countDocuments(filter),
  ]);

  return {
    logs,
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

/** Look up by requestId (UUID) or by MongoDB _id. */
async function getLogById(id) {
  assertDb();
  const or = [{ requestId: id }];
  if (mongoose.isValidObjectId(id)) or.push({ _id: id });
  const log = await RequestLog.findOne({ $or: or }).select('-__v').lean();
  if (!log) throw new AppError(`No request log found with id "${id}".`, 404, 'LOG_NOT_FOUND');
  return log;
}

async function getDistinctModels() {
  assertDb();
  return RequestLog.distinct('modelName');
}

module.exports = { saveLog, getLogs, getLogById, getDistinctModels, assertDb };
