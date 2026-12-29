import net from "node:net";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Check if a TCP port can be bound on localhost (handles Windows Hyper-V/WinNAT EACCES exclusions).
 * @param {number} port
 * @returns {Promise<boolean>}
 */
function canBindPort(port) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.unref();
    server.once("error", () => resolve(false));
    server.listen({ port, host: "127.0.0.1" }, () => {
      server.close(() => resolve(true));
    });
  });
}

async function resolveDevPort() {
  const preferred = Number(process.env.VITE_PORT) || 5173;
  const candidates = [preferred, 4173, 3001, 5500, 8080];
  for (const port of candidates) {
    if (await canBindPort(port)) {
      if (port !== preferred) {
        console.warn(
          `[vite] Port ${preferred} is unavailable or reserved by OS (EACCES). Using http://localhost:${port} instead.`
        );
      }
      return port;
    }
  }
  return 0;
}

export default defineConfig(async ({ command }) => {
  const devPort = command === "serve" ? await resolveDevPort() : 5173;

  return {
    plugins: [react(), tailwindcss()],
    server: {
      host: "127.0.0.1",
      port: devPort,
      strictPort: false,
    },
    resolve: {
      alias: {
        "monaco-editor/esm/vs/editor/editor.api.js": path.resolve(
          __dirname,
          "src/features/collaboration/monacoApiShim.js"
        ),
      },
    },
    build: {
      minify: "esbuild",
      sourcemap: false,
      chunkSizeWarningLimit: 1000,
      rollupOptions: {
        output: {
          manualChunks: {
            "vendor-react": ["react", "react-dom", "react-router"],
            "vendor-clerk": ["@clerk/clerk-react"],
            "vendor-query": ["@tanstack/react-query"],
            "vendor-stream-video": ["@stream-io/video-react-sdk"],
            "vendor-stream-chat": ["stream-chat", "stream-chat-react"],
            "vendor-monaco": ["@monaco-editor/react", "y-monaco"],
            "vendor-yjs": [
              "yjs",
              "y-protocols/sync",
              "y-protocols/awareness",
              "lib0/encoding",
              "lib0/decoding",
            ],
            "vendor-ui": [
              "lucide-react",
              "react-hot-toast",
              "canvas-confetti",
              "react-resizable-panels",
            ],
          },
        },
      },
    },
  };
});
