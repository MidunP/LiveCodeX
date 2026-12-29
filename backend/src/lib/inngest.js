import { Inngest } from "inngest";
import { connectDB } from "./db.js";
import { upsertUserFromClerkProfile, deleteSyncedUser } from "../services/userSyncService.js";
import { expireAbandonedSessions } from "../services/sessionService.js";

export const inngest = new Inngest({ id: "live-code-x" });

function resolvePrimaryClerkEmail(data) {
  const addresses = Array.isArray(data?.email_addresses) ? data.email_addresses : [];
  const primaryId = data?.primary_email_address_id;
  const primary = primaryId ? addresses.find((e) => e.id === primaryId) : null;
  return primary?.email_address || addresses[0]?.email_address || "";
}

const syncUserCreated = inngest.createFunction(
  { id: "sync-user", retries: 5 },
  { event: "clerk/user.created" },
  async ({ event }) => {
    await connectDB();

    const { id, first_name, last_name, username, image_url } = event.data;
    await upsertUserFromClerkProfile({
      clerkId: id,
      email: resolvePrimaryClerkEmail(event.data),
      firstName: first_name,
      lastName: last_name,
      username,
      profileImage: image_url,
    });
  }
);

const syncUserUpdated = inngest.createFunction(
  { id: "sync-user-updated", retries: 5 },
  { event: "clerk/user.updated" },
  async ({ event }) => {
    await connectDB();

    const { id, first_name, last_name, username, image_url } = event.data;
    await upsertUserFromClerkProfile({
      clerkId: id,
      email: resolvePrimaryClerkEmail(event.data),
      firstName: first_name,
      lastName: last_name,
      username,
      profileImage: image_url,
    });
  }
);

const deleteUserFromDB = inngest.createFunction(
  { id: "delete-user-from-db", retries: 5 },
  { event: "clerk/user.deleted" },
  async ({ event }) => {
    await connectDB();
    const { id } = event.data;
    if (id) {
      await deleteSyncedUser(String(id));
    }
  }
);

const cleanupExpiredSessionsJob = inngest.createFunction(
  { id: "cleanup-expired-sessions", retries: 2 },
  { cron: "*/15 * * * *" },
  async () => {
    await connectDB();
    const count = await expireAbandonedSessions();
    return { expiredCount: count };
  }
);

export const functions = [
  syncUserCreated,
  syncUserUpdated,
  deleteUserFromDB,
  cleanupExpiredSessionsJob,
];
