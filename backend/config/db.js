const mongoose = require('mongoose');
const config = require('./env');

// Fail fast instead of silently queueing queries while MongoDB is down.
mongoose.set('bufferCommands', false);

const RETRY_DELAY_MS = 10000;
let retryTimer = null;

function isDbConnected() {
  return mongoose.connection.readyState === 1;
}

async function connectDB() {
  try {
    await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 5000 });
    console.log(`[db] Connected to MongoDB (${mongoose.connection.name})`);
  } catch (err) {
    console.error(`[db] MongoDB connection failed: ${err.message}`);
    console.error(`[db] Retrying in ${RETRY_DELAY_MS / 1000}s. The API keeps running; logging is disabled until connected.`);
    clearTimeout(retryTimer);
    retryTimer = setTimeout(connectDB, RETRY_DELAY_MS);
  }
}

mongoose.connection.on('disconnected', () => console.warn('[db] MongoDB disconnected'));
mongoose.connection.on('reconnected', () => console.log('[db] MongoDB reconnected'));

module.exports = { connectDB, isDbConnected };
