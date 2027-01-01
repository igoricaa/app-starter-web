import type { E2EConfig } from "e2e";
import { web } from "@e2e-dev/web";
import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";

// `bun run walk:local` writes this ignored file: the URL and the sign-in code.
// `e2e mcp` starts with a bare environment and loads the config for every session, so each load overwrites.
const walk = existsSync(".env.e2e") ? parseEnv(readFileSync(".env.e2e", "utf8")) : {};
Object.assign(process.env, walk);

// Without that file a session must fail, not reach a dev server and the shared database behind it.
const app = { url: walk.APP_URL ?? "https://start-walk-local-first.invalid" };

// The browser walk's two sizes. Each session opens with tests/open.e2e.ts.
export default {
  targets: [
    { name: "desktop", engine: web({ viewport: { width: 1440, height: 900 } }), app },
    { name: "mobile", engine: web({ viewport: { width: 390, height: 844 } }), app },
  ],
  secrets: {
    // The seeded accounts' fixed sign-in code, never set in production. A plain secret, because
    // e2e lets a `password` secret go only into a password field, and this one goes into a one-time-code field.
    "sign-in-code": () => process.env.TEST_OTP_CODE ?? "",
  },
} satisfies E2EConfig;
