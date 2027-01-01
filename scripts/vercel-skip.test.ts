import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll, assert, it } from "vitest";

const script = join(import.meta.dirname, "vercel-skip.sh");
const repo = mkdtempSync(join(tmpdir(), "vercel-skip-"));
afterAll(() => rmSync(repo, { recursive: true }));

const git = (...args: string[]) =>
  execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.test", ...args], {
    cwd: repo,
    encoding: "utf8",
  }).trim();

function commit(...files: string[]) {
  for (const file of files) {
    mkdirSync(dirname(join(repo, file)), { recursive: true });
    writeFileSync(join(repo, file), String(Math.random()));
  }
  git("add", ".");
  git("-c", "commit.gpgsign=false", "commit", "-qm", "change");
  return git("rev-parse", "HEAD");
}

// Vercel builds on exit 1 and skips on exit 0.
const skips = (previous: string, environment = "production") => {
  const env = { ...process.env, VERCEL_ENV: environment, VERCEL_GIT_PREVIOUS_SHA: previous };
  const { status } = spawnSync("bash", [script], { cwd: repo, env });
  assert.include([0, 1], status);
  return status === 0;
};

it("skips only a production build in which nothing the app is built from changed", () => {
  git("init", "-q");
  const source = commit("src/app.ts", "README.md");
  const docs = commit("README.md", "docs/a.txt", "tests/b.ts", "src/app.test.ts", ".github/ci.yml");
  assert.isTrue(skips(source));
  assert.isFalse(skips(source, "preview"));
  assert.isFalse(skips(docs), "a redeploy of the live commit");
  assert.isFalse(skips(""), "the first deployment");
  assert.isFalse(skips("0".repeat(40)), "a commit missing from the clone");

  commit("src/app.ts", "README.md");
  assert.isFalse(skips(docs));
});
