import mongoose from 'mongoose';

const cache = globalThis.__hardeesMongoCache || { conn: null, promise: null };
globalThis.__hardeesMongoCache = cache;

export async function connectDB() {
  if (cache.conn) return cache.conn;
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is not configured');
  if (!cache.promise) {
    cache.promise = mongoose.connect(process.env.MONGODB_URI, {
      dbName: process.env.MONGODB_DB_NAME || 'hardees_new_website',
      bufferCommands: false, serverSelectionTimeoutMS: 8000
    }).then(m => m).catch(err => { cache.promise = null; throw err; });
  }
  cache.conn = await cache.promise;
  return cache.conn;
}
