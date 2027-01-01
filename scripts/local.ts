// The app, built, on a free port, with a throwaway PostgreSQL and the seeded accounts. `bun run walk:local`
// runs until Ctrl-C and writes the ignored .env.e2e for the browser walk; `bun run e2e` runs the
// Playwright test on it and stops.
import { type ChildProcess, execFileSync, spawn } from "node:child_process";
import { randomBytes, randomInt } from "node:crypto";
import { once } from "node:events";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import startPostgres, { freePort, templateUrl } from "../tests/postgres";

const root = join(import.meta.dirname, "..");
const walkFile = join(root, ".env.e2e");
// The app is built and run from a copy without .env files: Vite, TanStack Start and Nitro each read
// .env.local in the folder they build, whatever their environment says.
const copy = mkdtempSync(join(tmpdir(), "app-local-"));
const serve = process.argv.includes("--serve");
// Children start from these alone, so a real key in a shell or in .env.local never reaches them.
const base = Object.fromEntries(
  ["PATH", "HOME", "TMPDIR", "CI"].flatMap((name) =>
    process.env[name] ? [[name, process.env[name]]] : [],
  ),
);

const children: ChildProcess[] = [];
// Each in its own process group, so stopping it also stops what it started.
function start(cwd: string, env: Record<string, string>, command: string, ...args: string[]) {
  const child = spawn(command, args, { cwd, env, stdio: "inherit", detached: true });
  child.on("error", () => {}); // without it, Node's own error ends this process before the cleanup
  if (!child.pid) throw new Error(`${command} could not start.`);
  children.push(child);
  return child;
}
async function run(...args: Parameters<typeof start>) {
  const child = start(...args);
  const [code] = await once(child, "exit");
  if (code !== 0) throw new Error(`${child.spawnargs.join(" ")} failed.`);
}
async function answers(url: string) {
  for (let tries = 0; tries < 240; tries++) {
    if (
      await fetch(url).then(
        (response) => response.ok,
        () => false,
      )
    )
      return;
    await sleep(250);
  }
  throw new Error(`${url} didn't answer in a minute.`);
}

let stopPostgres = async () => {};
let stopping = false;
async function stop(code: number): Promise<never> {
  if (!stopping) {
    stopping = true;
    if (serve) rmSync(walkFile, { force: true });
    const running = children.filter((child) => child.exitCode === null && !child.signalCode);
    const exits = running.map((child) => once(child, "exit"));
    // Hard: asked to stop, the server closes its port and then waits for its database connections.
    for (const child of running) process.kill(-child.pid!, "SIGKILL");
    await Promise.all(exits);
    await stopPostgres();
    // Last: a browser killed while it starts writes its profile there for a moment longer.
    rmSync(copy, { recursive: true, force: true });
    process.exit(code);
  }
  return new Promise(() => {});
}
// SIGHUP: the terminal was closed.
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
  process.on(signal, () => void stop(serve ? 0 : 1));
}

function copyApp() {
  const list = ["ls-files", "-z", "--cached", "--others", "--exclude-standard"];
  const files = execFileSync("git", list, { cwd: root, env: base, encoding: "utf8" }).split("\0");
  for (const file of files) {
    // "/" at the end: another worktree inside this one.
    if (!file || /(^|\/)\.env|\/$/.test(file) || !existsSync(join(root, file))) continue;
    // Bun on Linux copies a link only into a folder that exists.
    mkdirSync(dirname(join(copy, file)), { recursive: true });
    cpSync(join(root, file), join(copy, file));
  }
  // The packages only: the build keeps its own work in node_modules/.nitro, and two copies must not share that.
  mkdirSync(join(copy, "node_modules"));
  for (const name of readdirSync(join(root, "node_modules"))) {
    if (name.startsWith(".") && ![".bin", ".bun"].includes(name)) continue;
    symlinkSync(join(root, "node_modules", name), join(copy, "node_modules", name));
  }
}

try {
  copyApp();
  const port = await freePort();
  const url = `http://localhost:${port}`;
  const code = String(randomInt(100_000, 1_000_000));

  stopPostgres = await startPostgres();
  const app = {
    ...base,
    HOST: "localhost",
    PORT: String(port),
    DATABASE_URL: templateUrl(),
    SITE_URL: url,
    BETTER_AUTH_SECRET: randomBytes(32).toString("base64"),
    TEST_OTP_CODE: code,
  };
  const bun = ["bun", "--no-env-file"] as const;
  await Promise.all([
    run(root, app, ...bun, "scripts/seed.ts"),
    run(copy, base, ...bun, "run", "build"),
  ]);

  start(copy, app, "node", ".output/server/index.mjs").once("exit", () => {
    if (stopping) return;
    console.error("The app stopped.");
    void stop(1);
  });
  await answers(`${url}/api/auth/ok`);

  if (serve) {
    const lines = [`APP_URL=${url}`, `TEST_OTP_CODE=${code}`, "E2E_TELEMETRY_DISABLED=1", ""];
    rmSync(walkFile, { force: true }); // only a new file gets the mode
    writeFileSync(walkFile, lines.join("\n"), { mode: 0o600 });
    console.log(`Ready: ${url}. The sign-in code is in .env.e2e. Ctrl-C stops it all.`);
  } else {
    // TMPDIR: a stopped browser leaves its profile folder, so it goes where stop() cleans up.
    const env = { ...base, TMPDIR: copy, BASE_URL: url, TEST_OTP_CODE: code };
    await run(root, env, "bunx", "playwright", "test");
    await stop(0);
  }
} catch (error) {
  if (!stopping) console.error(error);
  await stop(1);
}
