import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import process from "node:process";

const rootDir = process.cwd();
const isWindows = process.platform === "win32";
const npmCmd = isWindows ? "npm.cmd" : "npm";

function checkNodeVersion() {
  const major = Number.parseInt(process.versions.node.split(".")[0], 10);
  if (Number.isNaN(major) || major < 20) {
    console.error(`[setup] Node.js >= 20.0.0 is required. Detected Node ${process.versions.node}.`);
    process.exit(1);
  }
  console.log(`[setup] Node.js ${process.versions.node} OK`);
}

function installWorkspace(label, dir) {
  const lockfile = path.join(dir, "package-lock.json");
  const args = existsSync(lockfile) ? ["ci"] : ["install"];
  console.log(`[setup] Installing ${label} dependencies (${npmCmd} ${args.join(" ")})...`);

  const result = spawnSync(npmCmd, args, {
    cwd: dir,
    stdio: "inherit",
    shell: isWindows,
  });

  if (result.status !== 0) {
    console.error(`[setup] Failed to install ${label} dependencies.`);
    process.exit(result.status || 1);
  }
}

function checkEnvHints() {
  const checks = [
    { env: path.join(rootDir, "backend", ".env"), example: "backend/.env.example" },
    { env: path.join(rootDir, "frontend", ".env"), example: "frontend/.env.example" },
  ];

  for (const { env, example } of checks) {
    if (!existsSync(env)) {
      console.warn(
        `[setup] Missing ${path.relative(rootDir, env)}. Copy ${example} and configure your credentials (existing .env files are never overwritten).`
      );
    } else {
      console.log(`[setup] Found ${path.relative(rootDir, env)} (preserved)`);
    }
  }
}

checkNodeVersion();
installWorkspace("root", rootDir);
installWorkspace("backend", path.join(rootDir, "backend"));
installWorkspace("frontend", path.join(rootDir, "frontend"));
checkEnvHints();
console.log("[setup] Setup complete. Run `npm run dev` to start frontend and backend.");
