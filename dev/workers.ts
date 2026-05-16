import { exec, type ChildProcess } from "child_process";

let child_process: ChildProcess | null = null;
let state: "idle" | "working" | "error" | "cooling" = "idle";
let lastRun: Date | null = null;

const WORKER_INTERVAL_MS = 1000 * 60 * 10; // 10 min

function logStatus() {
  const emoji =
    state === "idle"
      ? "⏳"
      : state === "working"
        ? "⚙️"
        : state === "cooling"
          ? "❄️"
          : state === "error"
            ? "❌"
            : "❓";
  const msg = `[${new Date().toLocaleTimeString()}] ${emoji} Worker state: ${state}`;
  console.log(msg);
}

async function runWorker() {
  if (state === "working") {
    console.log("🚫 Worker is already running. Skipping this cycle.");
    return;
  }
  state = "working";
  logStatus();
  lastRun = new Date();
  child_process = exec("bun run worker:instagram", (err, stdout, stderr) => {
    if (err) {
      state = "error";
      console.error("❌ Worker failed!", err.message ?? err);
      setTimeout(() => {
        state = "idle";
        logStatus();
      }, 5000);
      return;
    }
    if (stderr) {
      console.warn("⚠️ Worker stderr:", stderr);
    }
    state = "cooling";
    logStatus();
    setTimeout(() => {
      state = "idle";
      logStatus();
    }, 5000);
  });
  child_process.stdout?.on("data", (data) => {
    process.stdout.write("🔄 " + data);
  });
  child_process.stderr?.on("data", (data) => {
    process.stderr.write("🛑 " + data);
  });
}

logStatus();

setInterval(() => {
  console.log("⏱️ Triggering Instagram worker process...");
  runWorker();
}, WORKER_INTERVAL_MS);

// Optionally: run once immediately on startup
runWorker();
