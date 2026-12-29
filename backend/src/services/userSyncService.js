import { clerkClient } from "@clerk/express";
import User from "../models/User.js";
import { upsertStreamUser, deleteStreamUser } from "../lib/stream.js";
import { logger } from "../utils/logger.js";

/**
 * Build a clean display name from Clerk user fields.
 * @param {{ firstName?: string | null, lastName?: string | null, username?: string | null, email?: string }} data
 */
function buildDisplayName({ firstName, lastName, username, email }) {
  const combined = `${firstName || ""} ${lastName || ""}`.trim();
  if (combined) return combined;
  if (username && username.trim()) return username.trim();
  if (email) return email.split("@")[0];
  return "Developer";
}

/**
 * Idempotently upsert a MongoDB User from verified Clerk profile attributes.
 * Safe to call concurrently from webhooks, Inngest retries, and JIT auth sync.
 * @param {{ clerkId: string, email: string, firstName?: string | null, lastName?: string | null, username?: string | null, profileImage?: string | null, syncStream?: boolean }} profile
 */
export async function upsertUserFromClerkProfile(profile) {
  const {
    clerkId,
    email,
    firstName,
    lastName,
    username,
    profileImage,
    syncStream = true,
  } = profile;
  const normalizedEmail = (email || `${clerkId}@users.livecodex.local`).toLowerCase().trim();
  const name = buildDisplayName({ firstName, lastName, username, email: normalizedEmail });
  const image = profileImage || "";

  let user;
  try {
    user = await User.findOneAndUpdate(
      { clerkId },
      {
        $set: {
          name,
          email: normalizedEmail,
          profileImage: image,
        },
        $setOnInsert: {
          clerkId,
        },
      },
      {
        upsert: true,
        new: true,
        runValidators: true,
      }
    );
  } catch (err) {
    // Handle concurrent insert race or email collision with existing clerkId record
    if (err?.code === 11000) {
      user = await User.findOne({ clerkId });
      if (!user) {
        user = await User.findOneAndUpdate(
          { email: normalizedEmail },
          { $set: { clerkId, name, profileImage: image } },
          { new: true }
        );
      }
      if (!user) throw err;
    } else {
      throw err;
    }
  }

  if (syncStream && user) {
    upsertStreamUser({
      id: user.clerkId,
      name: user.name,
      image: user.profileImage,
    }).catch((err) => {
      logger.warn("stream_user_sync_deferred", { clerkId: user.clerkId, message: err?.message });
    });
  }

  return user;
}

/**
 * Resolve the MongoDB User for a verified Clerk userId.
 * If the Clerk webhook / Inngest sync hasn't run yet, performs safe JIT server-side provisioning
 * directly from Clerk's verified Backend API.
 * @param {string} clerkId
 * @param {{ fetchClerkUser?: (id: string) => Promise<any> }} [deps]
 */
export async function ensureUserSynced(clerkId, deps = {}) {
  const existing = await User.findOne({ clerkId });
  if (existing) return existing;

  const fetcher = deps.fetchClerkUser || ((id) => clerkClient.users.getUser(id));
  const clerkUser = await fetcher(clerkId);

  const primaryEmail =
    clerkUser?.emailAddresses?.find((e) => e.id === clerkUser.primaryEmailAddressId)
      ?.emailAddress ||
    clerkUser?.emailAddresses?.[0]?.emailAddress ||
    clerkUser?.email ||
    `${clerkId}@users.livecodex.local`;

  logger.info("jit_user_provisioned", { clerkId });

  return upsertUserFromClerkProfile({
    clerkId,
    email: primaryEmail,
    firstName: clerkUser?.firstName,
    lastName: clerkUser?.lastName,
    username: clerkUser?.username,
    profileImage: clerkUser?.imageUrl || clerkUser?.profileImage || "",
  });
}

/**
 * Delete user from MongoDB and Stream idempotently on Clerk user deletion.
 * @param {string} clerkId
 * @param {{ syncStream?: boolean }} [options]
 */
export async function deleteSyncedUser(clerkId, { syncStream = true } = {}) {
  await User.deleteOne({ clerkId });
  if (syncStream) {
    await deleteStreamUser(clerkId);
  }
  logger.info("user_deleted", { clerkId });
}
