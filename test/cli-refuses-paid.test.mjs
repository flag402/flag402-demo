import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const DIR = dirname(fileURLToPath(import.meta.url));
const CLI = join(DIR, "../check-before-you-pay.mjs");

describe("CLI paid-path refusal", () => {
  it("refuses --confirm-paid and similar flags without making a network call", () => {
    for (const flag of ["--confirm-paid", "--confirm-paid-preflight", "--pay"]) {
      const r = spawnSync(process.execPath, [CLI, flag], { encoding: "utf8" });
      assert.equal(r.status, 2, flag);
      assert.match(r.stderr, /Refusing to pay/);
      assert.doesNotMatch(r.stdout + r.stderr, /0x[0-9a-fA-F]{64}/);
    }
  });
});
