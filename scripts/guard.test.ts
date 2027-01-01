import { spawnSync } from "node:child_process";
import { assert, describe, it } from "vitest";
import { migrationRefusal, refusal } from "./guard";

const direct = "ep-prod-123.c-2.eu-central-1.aws.neon.tech";
const pooled = direct.replace(/^([^.]+)/, "$1-pooler");
const query = "?channel_binding=require&sslmode=require";
const url = (host: string, rest = query, password = "password") =>
  `postgresql://neondb_owner:${password}@${host}/neondb${rest}`;

describe("the build guard", () => {
  const env = {
    VERCEL_ENV: "production",
    VERCEL_GIT_COMMIT_REF: "main",
    DATABASE_URL: url(pooled),
    DATABASE_URL_UNPOOLED: url(direct),
  };

  it("lets production through only from main, without TEST_OTP_CODE and with both URLs", () => {
    assert.isUndefined(refusal(env));
    assert.match(refusal({ ...env, DATABASE_URL: "" })!, /DATABASE_URL is/);
    assert.match(refusal({ ...env, DATABASE_URL_UNPOOLED: "" })!, /DATABASE_URL_UNPOOLED/);
    assert.match(refusal({ ...env, VERCEL_GIT_COMMIT_REF: "feature" })!, /only from main/);
    assert.match(refusal({ ...env, TEST_OTP_CODE: "424242" })!, /TEST_OTP_CODE/);
  });

  it("refuses every other build", () => {
    for (const environment of ["preview", "development", "staging", "", undefined]) {
      assert.match(refusal({ ...env, VERCEL_ENV: environment })!, /only production/, environment);
    }
  });

  it("stops Vercel's build of a preview before it touches a database", () => {
    const { status, stdout, stderr } = spawnSync("bash", ["scripts/vercel-build.sh"], {
      encoding: "utf8",
      env: {
        PATH: process.env.PATH,
        ...env,
        VERCEL_ENV: "preview",
        // Migrating it would fail with a connection error instead.
        DATABASE_URL_UNPOOLED: "postgresql://postgres@127.0.0.1:1/postgres",
      },
    });
    assert.strictEqual(status, 1);
    assert.strictEqual(stdout, "");
    assert.match(stderr, /^Refusing to build: VERCEL_ENV is 'preview'.*\n$/);
  });
});

describe("the migration guard", () => {
  it("accepts a direct Neon URL, in the shape Vercel's integration sets, or a local server", () => {
    // The integration also sets PGHOST and PGPASSWORD; pg ignores both for these URLs.
    const env = { PGHOST: pooled, PGPASSWORD: "fake-password" };
    for (const accepted of [
      url(direct),
      url(direct, "?sslmode=require"),
      url(direct, "?sslmode=verify-full"),
      "postgresql://postgres@localhost:5432/postgres",
      "postgresql://postgres@127.0.0.1:61234/app_template",
    ]) {
      assert.isUndefined(migrationRefusal({ ...env, DATABASE_URL_UNPOOLED: accepted }), accepted);
    }
  });

  it("refuses a pooled, hostless, rerouted, unverified or unparseable URL", () => {
    for (const refused of [
      undefined,
      "",
      "not a url",
      url(pooled),
      url(`${direct}.`),
      url(direct.toUpperCase()),
      url(direct.replace("ep-", "%65p-")),
      url(`${direct}:6543`),
      url(`${direct}.evil.example`),
      url("3.125.57.42"),
      // No host: pg would use PGHOST.
      url(""),
      "postgresql://u:p@/db",
      url("", `?host=${direct}`),
      url(direct, `?host=${pooled}`),
      url("localhost", `?host=${pooled}`),
      // Neon's endpoint in the options or the password.
      url(direct, `${query}&options=endpoint%3Dep-other-456`),
      url(direct, query, "endpoint=ep-other-456;password"),
      url(direct, query, "endpoint%3Dep-other-456%24password"),
      url(direct, query, "PROJECT=ep-other-456;password"),
      // No password: pg would read PGPASSWORD.
      url(direct, query, ""),
      `postgresql://neondb_owner@${direct}/neondb${query}`,
      // TLS that might not verify.
      url(direct, ""),
      url(direct, "?channel_binding=require"),
      url(direct, "?sslmode=no-verify"),
      url(direct, "?sslmode=disable"),
      url(direct, "?sslmode=allow"),
      url(direct, "?sslmode=prefer"),
      url(direct, "?sslmode=verify-ca"),
      url(direct, "?sslmode=require&sslmode=no-verify"),
    ]) {
      const env = { DATABASE_URL_UNPOOLED: refused, PGHOST: pooled, PGPASSWORD: "fake-password" };
      assert.isDefined(migrationRefusal(env), refused);
    }
  });

  it("refuses PGOPTIONS and PGHOSTADDR", () => {
    const env = { DATABASE_URL_UNPOOLED: url(direct) };
    assert.match(migrationRefusal({ ...env, PGOPTIONS: "endpoint=ep-other-456" })!, /PGOPTIONS/);
    assert.match(migrationRefusal({ ...env, PGHOSTADDR: "3.125.57.42" })!, /PGHOSTADDR/);
  });
});
