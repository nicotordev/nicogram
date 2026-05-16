import { spawn } from "node:child_process";
import path from "node:path";

export function triggerInstagramWorker(...args: string[]): void {
  const resetProfile = args.includes("--reset-profile");
  const workerArgs = args.filter((a) => a !== "--reset-profile");

  const workerPath = path.join(
    process.cwd(),
    "workers/process-instagram-account.worker.ts",
  );

  const child = spawn("bun", [workerPath, ...workerArgs], {
    cwd: process.cwd(),
    detached: true,
    stdio: "ignore",
    env: {
      ...process.env,
      ...(resetProfile ? { AUTOMATION_RESET_PROFILE: "true" } : {}),
    },
  });
  child.unref();
}
