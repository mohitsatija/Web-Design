const mongoose = require('mongoose');

let mongoConnected = false;
let connectionMode = 'initializing';

async function connectDB() {
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/mohitsatijaweb';
  if (process.env.FORCE_LOCAL_DB === 'true') {
    mongoConnected = false;
    connectionMode = 'local-json-store';
    return { connected: false, mode: connectionMode };
  }

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 2500,
      socketTimeoutMS: 5000,
    });
    mongoConnected = true;
    connectionMode = 'mongodb';
    console.log(`[DB] Connected to MongoDB (${mongoose.connection.name})`);
    return { connected: true, mode: connectionMode };
  } catch (err) {
    mongoConnected = false;
    connectionMode = 'local-json-store';
    console.warn(`[DB] MongoDB unavailable (${err.message}). Running with persistent local JSON store fallback.`);
    return { connected: false, mode: connectionMode };
  }
}

function isMongoConnected() {
  return mongoConnected && mongoose.connection.readyState === 1;
}

function getDbMode() {
  return connectionMode;
}

module.exports = { connectDB, isMongoConnected, getDbMode };
