import { spawn, exec, type ChildProcess } from "child_process";

let accountChild: ChildProcess | null = null;
let workflowLoopChild: ChildProcess | null = null;
let accountState: "idle" | "working" | "error" | "cooling" = "idle";

const WORKER_INTERVAL_MS = 1000 * 60 * 10; // 10 min

function logStatus(label: string, state: typeof accountState) {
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
  const msg = `[${new Date().toLocaleTimeString()}] ${emoji} ${label}: ${state}`;
  console.log(msg);
}

function runAccountWorker() {
  if (accountState === "working") {
    console.log("🚫 Account worker already running. Skipping.");
    return;
  }
  accountState = "working";
  logStatus("Account worker", accountState);
  accountChild = exec("bun run worker:instagram", (err, _stdout, stderr) => {
    if (err) {
      accountState = "error";
      console.error("❌ Account worker failed!", err.message ?? err);
      setTimeout(() => {
        accountState = "idle";
        logStatus("Account worker", accountState);
      }, 5000);
      return;
    }
    if (stderr) console.warn("⚠️ Account worker stderr:", stderr);
    accountState = "cooling";
    logStatus("Account worker", accountState);
    setTimeout(() => {
      accountState = "idle";
      logStatus("Account worker", accountState);
    }, 5000);
  });
  accountChild.stdout?.on("data", (data) => {
    process.stdout.write("🔄 " + data);
  });
  accountChild.stderr?.on("data", (data) => {
    process.stderr.write("🛑 " + data);
  });
}

function startWorkflowLoopWorker() {
  if (workflowLoopChild) {
    console.log("⚡ Workflow loop worker already started.");
    return;
  }

  console.log("⚡ Starting workflow loop worker…");
  workflowLoopChild = spawn("bun", ["run", "workers:workflow"], {
    cwd: process.cwd(),
    stdio: ["ignore", "pipe", "pipe"],
  });

  workflowLoopChild.stdout?.on("data", (data) => {
    process.stdout.write("⚡ " + data);
  });
  workflowLoopChild.stderr?.on("data", (data) => {
    process.stderr.write("🛑 " + data);
  });

  workflowLoopChild.on("exit", (code) => {
    console.warn(`⚡ Workflow loop worker exited (${code ?? "?"}). Restarting in 5s…`);
    workflowLoopChild = null;
    setTimeout(startWorkflowLoopWorker, 5000);
  });
}

logStatus("Account worker", accountState);

setInterval(() => {
  console.log("⏱️ Triggering Instagram account worker…");
  runAccountWorker();
}, WORKER_INTERVAL_MS);

runAccountWorker();
startWorkflowLoopWorker();
