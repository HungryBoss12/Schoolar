import { spawn, spawnSync } from "node:child_process";

const build = spawnSync("npm", ["run", "worker:build"], {
  stdio: "inherit",
  shell: true,
});
if (build.status) process.exit(build.status ?? 1);

const child = spawn(
  "npx",
  [
    "wrangler",
    "dev",
    "--port",
    "3193",
    "--ip",
    "127.0.0.1",
    "--persist-to",
    ".wrangler/e2e-state",
  ],
  { stdio: "inherit", shell: true },
);

const stop = () => {
  if (!child.killed) child.kill();
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
child.on("exit", (code) => process.exit(code ?? 1));
