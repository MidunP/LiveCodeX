import mongoose from "mongoose";
import { ENV } from "../config/env.js";
import { logger } from "../utils/logger.js";

/** @type {any} */
let devMemoryServer = null;

/**
 * Connect to MongoDB idempotently.
 * In development, supports opt-in USE_IN_MEMORY_DB=true via mongodb-memory-server
 * when a remote MongoDB Atlas cluster is unavailable.
 * @param {string} [uri]
 */
export const connectDB = async (uri = ENV.DB_URL) => {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  let targetUri = uri;

  if (process.env.USE_IN_MEMORY_DB === "true") {
    if (ENV.NODE_ENV === "production") {
      throw new Error("USE_IN_MEMORY_DB=true is not permitted in production.");
    }
    const { MongoMemoryServer } = await import("mongodb-memory-server");
    devMemoryServer = await MongoMemoryServer.create();
    targetUri = devMemoryServer.getUri();
    logger.warn("mongodb_using_dev_in_memory_instance", {
      note: "Data will reset on restart. Configure DB_URL in backend/.env for persistent storage.",
    });
  }

  if (!targetUri) {
    throw new Error(
      "DB_URL is not defined in backend/.env. Set a valid MongoDB Atlas/local URI or set USE_IN_MEMORY_DB=true for local development."
    );
  }

  try {
    const conn = await mongoose.connect(targetUri, {
      serverSelectionTimeoutMS: 10000,
    });

    logger.info("mongodb_connected", {
      host: conn.connection.host,
      dbName: conn.connection.name,
    });

    return conn.connection;
  } catch (error) {
    const msg = String(error?.message || "");
    if (msg.includes("querySrv ENOTFOUND") || msg.includes("ENOTFOUND")) {
      throw new Error(
        `MongoDB DNS lookup failed (${msg}). The cluster hostname in backend/.env (DB_URL) does not exist or cannot be resolved. Verify your MongoDB Atlas cluster is active and copy a fresh connection string into backend/.env, or run locally with USE_IN_MEMORY_DB=true.`,
        { cause: error }
      );
    }
    if (msg.includes("ECONNREFUSED")) {
      throw new Error(
        `MongoDB connection refused (${msg}). Ensure your MongoDB server is running or check DB_URL in backend/.env.`,
        { cause: error }
      );
    }
    throw error;
  }
};

export const disconnectDB = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    logger.info("mongodb_disconnected");
  }
  if (devMemoryServer) {
    await devMemoryServer.stop();
    devMemoryServer = null;
  }
};

export const isDbConnected = () => mongoose.connection.readyState === 1;
