import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  BASE_NETWORK,
  BASE_USDC,
  FLAG402_PAYTO,
  PREFLIGHT_MAX_ATOMIC,
} from "../src/constants.mjs";
import {
  PaymentPolicyError,
  assertAcceptableRequirement,
  makeSellerSelector,
  selectPreflightRequirements,
} from "../src/policy.mjs";
import {
  OTHER_PAYTO,
  POLYGON_NETWORK,
  SELLER_PAYTO,
  accept,
  liveShapedPreflightAccept,
} from "../src/fixtures.mjs";

describe("preflight payment policy", () => {
  it("accepts the live-shaped Flag402 $0.01 Base offer", () => {
    const selected = selectPreflightRequirements(2, [liveShapedPreflightAccept()]);
    const amount = assertAcceptableRequirement(selected);
    assert.equal(amount, PREFLIGHT_MAX_ATOMIC);
    assert.equal(selected.network, BASE_NETWORK);
    assert.equal(selected.payTo, FLAG402_PAYTO);
    assert.equal(selected.asset, BASE_USDC);
  });

  it("refuses a different payTo", () => {
    assert.throws(
      () => selectPreflightRequirements(2, [accept({ payTo: OTHER_PAYTO })]),
      (err) =>
        err instanceof PaymentPolicyError &&
        /payTo/i.test(err.message) &&
        err.message.includes(OTHER_PAYTO),
    );
  });

  it("refuses an amount above the $0.01 cap", () => {
    assert.throws(
      () => selectPreflightRequirements(2, [accept({ amount: "10001" })]),
      (err) => err instanceof PaymentPolicyError && /exceeds cap/.test(err.message),
    );
  });

  it("refuses the SDK default $1 amount", () => {
    assert.throws(
      () => selectPreflightRequirements(2, [accept({ amount: "1000000" })]),
      /exceeds cap/,
    );
  });

  it("accepts a lower amount under the cap", () => {
    const selected = selectPreflightRequirements(2, [accept({ amount: "1" })]);
    assert.equal(assertAcceptableRequirement(selected), 1n);
  });

  it("refuses a wrong network", () => {
    assert.throws(
      () => selectPreflightRequirements(2, [accept({ network: "eip155:1" })]),
      /network is eip155:1, expected eip155:8453/,
    );
  });

  it("refuses a Polygon offer", () => {
    assert.throws(
      () => selectPreflightRequirements(2, [accept({ network: POLYGON_NETWORK })]),
      /network is eip155:137, expected eip155:8453/,
    );
  });

  it("refuses an Arc offer", () => {
    assert.throws(
      () => selectPreflightRequirements(2, [accept({ network: "eip155:5042002" })]),
      /network is eip155:5042002, expected eip155:8453/,
    );
  });

  it("refuses a non-USDC asset even when payTo, network, and amount match", () => {
    assert.throws(
      () =>
        selectPreflightRequirements(2, [
          accept({ asset: "0x4200000000000000000000000000000000000006" }),
        ]),
      /official Base USDC/,
    );
  });

  it("skips a Polygon offer and selects a later valid Flag402 offer", () => {
    const selected = selectPreflightRequirements(2, [
      accept({ network: POLYGON_NETWORK, amount: "10000" }),
      liveShapedPreflightAccept(),
    ]);
    assert.equal(selected.network, BASE_NETWORK);
    assert.equal(selected.payTo, FLAG402_PAYTO);
    assert.equal(selected.amount, "10000");
  });

  it("does not pay a valid-looking offer that is over cap even if it is listed after a Polygon offer", () => {
    assert.throws(
      () =>
        selectPreflightRequirements(2, [
          accept({ network: POLYGON_NETWORK }),
          accept({ amount: "20000" }),
        ]),
      /no acceptable payment option/,
    );
  });

  it("is case-insensitive for payTo and asset", () => {
    const selected = selectPreflightRequirements(2, [
      accept({
        payTo: FLAG402_PAYTO.toLowerCase(),
        asset: BASE_USDC.toUpperCase(),
      }),
    ]);
    assert.equal(assertAcceptableRequirement(selected), PREFLIGHT_MAX_ATOMIC);
  });

  it("refuses a non-exact scheme", () => {
    assert.throws(
      () => selectPreflightRequirements(2, [accept({ scheme: "upto" })]),
      /scheme is upto, expected exact/,
    );
  });

  it("refuses a missing scheme", () => {
    const raw = accept();
    delete raw.scheme;
    assert.throws(
      () => selectPreflightRequirements(2, [raw]),
      (err) =>
        err instanceof PaymentPolicyError &&
        /scheme is \(missing\), expected exact/.test(err.message),
    );
  });

  it("rejects an ambiguous 402 with more than one valid accept", () => {
    assert.throws(
      () =>
        selectPreflightRequirements(2, [
          liveShapedPreflightAccept(),
          accept({ amount: "9999" }),
        ]),
      (err) =>
        err instanceof PaymentPolicyError &&
        /ambiguous 402 has 2 acceptable payment options/.test(err.message),
    );
  });

  it("refuses a missing or non-integer amount", () => {
    assert.throws(
      () => selectPreflightRequirements(2, [accept({ amount: "0.01" })]),
      /not an integer atomic string/,
    );
  });
});

describe("seller selector (separate policy, never uncapped)", () => {
  it("requires an explicit payTo and cap", () => {
    assert.throws(() => makeSellerSelector({ maxAtomic: 10000n }), /allowlisted payTo/);
    assert.throws(() => makeSellerSelector({ payTo: SELLER_PAYTO }), /explicit maxAtomic/);
  });

  it("accepts the allowlisted seller under its own cap and refuses Flag402's payTo", () => {
    const selector = makeSellerSelector({ payTo: SELLER_PAYTO, maxAtomic: 5000n });
    const selected = selector(2, [accept({ payTo: SELLER_PAYTO, amount: "5000" })]);
    assert.equal(selected.payTo, SELLER_PAYTO);
    assert.throws(
      () => selector(2, [accept({ payTo: FLAG402_PAYTO, amount: "5000" })]),
      /payTo/,
    );
  });

  it("refuses a seller amount above the seller's own cap", () => {
    const selector = makeSellerSelector({ payTo: SELLER_PAYTO, maxAtomic: 5000n });
    assert.throws(
      () => selector(2, [accept({ payTo: SELLER_PAYTO, amount: "5001" })]),
      /exceeds cap/,
    );
  });
});
