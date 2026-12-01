import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { decideFromReport } from "../src/decide.mjs";
import { MOCK_PREFLIGHT_REPORTS } from "../src/fixtures.mjs";

describe("example decision policy", () => {
  it("pays the seller only on pass, and only as a decision", () => {
    const pass = decideFromReport(MOCK_PREFLIGHT_REPORTS.pass);
    assert.equal(pass.paySeller, true);
    assert.match(pass.reason, /does not pay the seller/);
  });

  it("skips warn and fail, and unknown verdicts", () => {
    assert.equal(decideFromReport(MOCK_PREFLIGHT_REPORTS.warn).paySeller, false);
    assert.equal(decideFromReport(MOCK_PREFLIGHT_REPORTS.fail).paySeller, false);
    assert.equal(decideFromReport({ verdict: "maybe" }).paySeller, false);
    assert.equal(decideFromReport(null).paySeller, false);
  });
});
