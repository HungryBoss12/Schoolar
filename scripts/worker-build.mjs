import { spawnSync } from "node:child_process";
import { copyFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

const result = spawnSync("npx", ["next", "build"], {
  stdio: "inherit",
  shell: true,
  env: { ...process.env, SCHOOLAR_TARGET: "worker" },
});

if ((result.status ?? 1) !== 0) process.exit(result.status ?? 1);

function walk(dir, files = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, files);
    else files.push(path);
  }
  return files;
}

const outDir = join(process.cwd(), "out");
for (const file of walk(outDir)) {
  if (!file.endsWith(`${sep}__PAGE__.txt`)) continue;
  const rel = relative(outDir, file);
  const parts = rel.split(sep);
  const flightIndex = parts.findIndex((part) => part.startsWith("__next."));
  if (flightIndex < 0) continue;
  const alias = join(outDir, ...parts.slice(0, flightIndex), parts.slice(flightIndex).join("."));
  if (alias !== file) copyFileSync(file, alias);
}

process.exit(0);
