import { afterEach, expect, it, vi } from "vitest";
import setup from "./postgres";

afterEach(() => vi.unstubAllEnvs());

it("refuses a test server that is not on this machine, because it drops a database there", async () => {
  for (const url of [
    "postgresql://postgres:password@db.invalid/postgres?sslmode=require",
    "postgresql://postgres@localhost:5432/postgres?host=db.invalid",
  ]) {
    vi.stubEnv("TEST_DATABASE_URL", url);
    await expect(setup()).rejects.toThrow("on this machine");
  }
});
