// `bun run check:vercel`: every vercel.json builds only main, and its skip rule is a script that exists.
// Vercel refuses an ignoreCommand over 256 characters only when it deploys, after the merge.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { isDeepStrictEqual } from "node:util";

const files = execFileSync("git", ["ls-files", "vercel.json", "**/vercel.json"], {
  encoding: "utf8",
})
  .split("\n")
  .filter(Boolean);
const problems = files.flatMap((file) => {
  const { git, ignoreCommand = "" } = JSON.parse(readFileSync(file, "utf8"));
  const script = /^bash (\S+)/.exec(ignoreCommand)?.[1];
  return [
    !isDeepStrictEqual(git?.deploymentEnabled, { "**": false, main: true }) &&
      `${file}: git.deploymentEnabled must be { "**": false, "main": true }.`,
    ignoreCommand.length > 256 && `${file}: ignoreCommand is over Vercel's 256 characters.`,
    !(script && existsSync(join(dirname(file), script))) &&
      `${file}: ignoreCommand must be \`bash <script>\`, and the script must exist.`,
  ].filter(Boolean);
});
if (files.length === 0) problems.push("No vercel.json found.");
for (const problem of problems) console.error(problem);
process.exit(problems.length === 0 ? 0 : 1);
