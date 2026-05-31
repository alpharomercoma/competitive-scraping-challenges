// Self-contained solver runner: spawns the server, runs a solver, tears down.
//   node scripts/run-solver.mjs <megacorp|syndicate|specimen>
import { spawn } from "node:child_process";

const which = process.argv[2];
if (!which) {
  console.error("usage: node scripts/run-solver.mjs <megacorp|syndicate|specimen>");
  process.exit(1);
}
const PORT = 3200;
const BASE = `http://localhost:${PORT}`;

const server = spawn("npm", ["run", "start", "--", "-p", String(PORT)], {
  stdio: "ignore",
  env: { ...process.env, ALLOW_GEO_DEBUG: "1", CAPTCHA_DISABLED: "1" },
});

async function waitReady(timeoutMs = 45000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      if ((await fetch(`${BASE}/api/leaderboard`)).ok) return;
    } catch {
      /* not up */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("server not ready");
}

try {
  await waitReady();
} catch (e) {
  console.error("[runner]", e);
  server.kill("SIGKILL");
  process.exit(0); // exit 0 so output is shown
}
console.log(`[runner] server ready on ${PORT}`);

const solver = spawn("npx", ["tsx", `scripts/solver-example/${which}.ts`], {
  stdio: "inherit",
  env: { ...process.env, BASE_URL: BASE },
});

solver.on("exit", (code) => {
  console.log(`[runner] solver exited code=${code}`);
  server.kill("SIGKILL");
  process.exit(0); // always 0 so the harness shows our output
});
