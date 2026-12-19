import mongoose from 'mongoose'

import { config } from './index.js'

let connected = false

/**
 * Connects to MongoDB (Atlas in production). MongoDB is not required for
 * session functionality (that lives entirely in Redis) — it exists here
 * for the Phase 6 moderation-report collection. In development, a missing
 * or unreachable MongoDB is tolerated (MONGO_OPTIONAL) so the rest of the
 * app stays testable, but this is always logged loudly, never silent.
 */
export async function connectDatabase() {
  if (!config.mongoUri) {
    if (config.mongoOptional) {
      console.warn(
        '[mongo] MONGODB_URI is not set — running WITHOUT MongoDB. Moderation persistence (Phase 6) is unavailable.'
      )
      return
    }
    throw new Error('MONGODB_URI is required (set MONGO_OPTIONAL=true to allow running without it)')
  }

  try {
    await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 5000 })
    connected = true
    console.log('[mongo] connected')
  } catch (err) {
    if (config.mongoOptional) {
      console.warn(`[mongo] connection failed — running WITHOUT MongoDB: ${err.message}`)
      return
    }
    throw err
  }

  mongoose.connection.on('error', (err) => {
    console.error(`[mongo] connection error: ${err.message}`)
    connected = false
  })
  mongoose.connection.on('disconnected', () => {
    connected = false
  })
}

export function isDatabaseConnected() {
  return connected
}

export async function closeDatabase() {
  if (connected) await mongoose.disconnect()
}
