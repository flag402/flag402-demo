import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import {
  BASE_NETWORK,
  FLAG402_PAYTO,
  PREFLIGHT_MAX_USD,
} from "../src/constants.mjs";
import {
  preflightClientConfig,
  registeredNetworks,
  sellerClientConfig,
} from "../src/client.mjs";
import { SELLER_PAYTO } from "../src/fixtures.mjs";

function ephemeralAccount() {
  return privateKeyToAccount(generatePrivateKey());
}

describe("preflight client config", () => {
  it("registers only Base eip155:8453", () => {
    assert.deepEqual(registeredNetworks(), [BASE_NETWORK]);
    const cfg = preflightClientConfig(ephemeralAccount());
    assert.equal(cfg.schemes.length, 1);
    assert.equal(cfg.schemes[0].network, "eip155:8453");
    assert.ok(!cfg.schemes.some((s) => s.network === "eip155:*" || s.network !== BASE_NETWORK));
  });

  it("sets a $0.01 spend cap and a preflight selector; never disables spend controls", () => {
    const cfg = preflightClientConfig(ephemeralAccount());
    assert.equal(cfg.spendControls.maxAmountPerPayment, PREFLIGHT_MAX_USD);
    assert.notEqual(cfg.spendControls, false);
    assert.notEqual(cfg.spendControls.maxAmountPerPayment, "$1");
    assert.equal(typeof cfg.paymentRequirementsSelector, "function");
  });

  it("requires a signer", () => {
    assert.throws(() => preflightClientConfig(null), /signer account/);
  });
});

describe("seller client config is a separate, explicitly capped client", () => {
  it("refuses to build without an explicit cap or payTo", () => {
    const account = ephemeralAccount();
    assert.throws(() => sellerClientConfig(account, { payTo: SELLER_PAYTO }), /explicit/);
    assert.throws(() => sellerClientConfig(account, { maxAmountPerPayment: "$0.05" }), /allowlisted payTo/);
  });

  it("refuses the SDK default $1 cap, spendControls: false, other networks, and Flag402's payTo", () => {
    const account = ephemeralAccount();
    assert.throws(
      () => sellerClientConfig(account, { payTo: SELLER_PAYTO, maxAmountPerPayment: "$1" }),
      /default \$1/,
    );
    assert.throws(
      () => sellerClientConfig(account, { payTo: FLAG402_PAYTO, maxAmountPerPayment: "$0.02" }),
      /not Flag402/,
    );
    assert.throws(
      () =>
        sellerClientConfig(account, {
          payTo: SELLER_PAYTO,
          maxAmountPerPayment: "$0.02",
          network: "eip155:137",
        }),
      /only register eip155:8453/,
    );
  });

  it("builds a Base-only config with its own cap and selector, distinct from the preflight client", () => {
    const account = ephemeralAccount();
    const pre = preflightClientConfig(account);
    const seller = sellerClientConfig(account, {
      payTo: SELLER_PAYTO,
      maxAmountPerPayment: "$0.05",
    });
    assert.equal(seller.schemes.length, 1);
    assert.equal(seller.schemes[0].network, BASE_NETWORK);
    assert.equal(seller.spendControls.maxAmountPerPayment, "$0.05");
    assert.notEqual(seller.paymentRequirementsSelector, pre.paymentRequirementsSelector);
    assert.notEqual(seller.spendControls.maxAmountPerPayment, pre.spendControls.maxAmountPerPayment);
  });
});
