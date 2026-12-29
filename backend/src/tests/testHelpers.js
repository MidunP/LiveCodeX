import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import User from "../models/User.js";
import Session from "../models/Session.js";
import SessionDocument from "../models/SessionDocument.js";
import Submission from "../models/Submission.js";
import { setTestAuthResolver } from "../middleware/protectRoute.js";
import { setStreamAdapterForTest } from "../services/sessionService.js";

/** @type {MongoMemoryServer | null} */
let mongod = null;

export async function startTestDatabase() {
  let uri = process.env.TEST_MONGO_URI;
  if (!uri) {
    if (!mongod) {
      mongod = await MongoMemoryServer.create();
    }
    uri = mongod.getUri();
  }
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(uri);
  }
  return uri;
}

export async function clearTestDatabase() {
  await Promise.all([
    User.deleteMany({}),
    Session.deleteMany({}),
    SessionDocument.deleteMany({}),
    Submission.deleteMany({}),
  ]);
}

export async function stopTestDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (mongod) {
    await mongod.stop();
    mongod = null;
  }
}

/**
 * Configure a deterministic header-based test auth resolver for Supertest (`Authorization: Bearer <token>`).
 * @param {Record<string, { clerkId: string, firstName: string, lastName?: string, email: string }>} tokenMap
 */
export function configureTestAuth(tokenMap) {
  setTestAuthResolver(async (req) => {
    const header = req.headers.authorization;
    if (!header || !header.startsWith("Bearer ")) return null;
    const token = header.slice(7).trim();
    const profile = tokenMap[token];
    if (!profile) return null;
    return {
      clerkId: profile.clerkId,
      clerkUser: {
        firstName: profile.firstName,
        lastName: profile.lastName || "",
        email: profile.email,
        imageUrl: `https://example.com/${profile.clerkId}.png`,
      },
    };
  });
}

export function configureMockStreamAdapter(overrides = {}) {
  setStreamAdapterForTest({
    isConfigured: () => true,
    provision: async () => {},
    addMember: async () => {},
    cleanup: async () => {},
    ...overrides,
  });
}
