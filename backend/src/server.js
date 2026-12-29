import http from "node:http";
import { ENV, validateEnv } from "./config/env.js";
import { connectDB, disconnectDB } from "./lib/db.js";
import { createApp } from "./app.js";
import { attachCollaborationServer } from "./collaboration/collaborationServer.js";
import { expireAbandonedSessions } from "./services/sessionService.js";
import { logger } from "./utils/logger.js";

const startServer = async () => {
  try {
    const envCheck = validateEnv({ strict: ENV.NODE_ENV !== "test" });
    for (const warning of envCheck.warnings) {
      logger.warn("env_warning", { detail: warning });
    }

    await connectDB();

    const app = createApp();
    const server = http.createServer(app);
    const collab = attachCollaborationServer(server);

    // Periodic background expiration check every 10 minutes
    const expiryInterval = setInterval(
      () => {
        expireAbandonedSessions().catch((err) => {
          logger.error("scheduled_session_expiry_failed", { err });
        });
      },
      10 * 60 * 1000
    );
    expiryInterval.unref?.();

    server.listen(ENV.PORT, () => {
      logger.info("server_started", {
        port: ENV.PORT,
        env: ENV.NODE_ENV,
        executionProvider: ENV.EXECUTION_PROVIDER,
      });
    });

    let shuttingDown = false;
    const shutdown = async (signal) => {
      if (shuttingDown) return;
      shuttingDown = true;
      logger.info("server_shutdown_initiated", { signal });
      clearInterval(expiryInterval);

      try {
        await collab.shutdown();
        await /** @type {Promise<void>} */ (
          new Promise((resolve) => server.close(() => resolve()))
        );
        await disconnectDB();
        logger.info("server_shutdown_complete");
        process.exit(0);
      } catch (err) {
        logger.error("server_shutdown_error", { err });
        process.exit(1);
      }
    };

    process.on("SIGTERM", () => shutdown("SIGTERM"));
    process.on("SIGINT", () => shutdown("SIGINT"));
  } catch (error) {
    logger.error("server_start_failed", { err: error });
    process.exit(1);
  }
};

startServer();
