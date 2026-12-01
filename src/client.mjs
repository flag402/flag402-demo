/**
 * x402 clients for this demo.
 *
 * Payment policy:
 * - Register only Base eip155:8453, not eip155:* or any other network.
 * - Cap /preflight at $0.01 and allowlist Flag402's production payTo + Base USDC.
 * - Do not reuse an uncapped client (the SDK default cap is $1; this demo
 *   sets an explicit cap and does not pass spendControls: false).
 * - If the caller later pays an unknown seller, they must use createSellerClient
 *   with its own explicit cap and payTo allowlist, and only after preflight says
 *   the offer is OK. This demo's CLI does not pay the seller.
 */
import { wrapFetchWithPaymentFromConfig } from "@x402/fetch";
import { ExactEvmScheme } from "@x402/evm";
import {
  BASE_NETWORK,
  BASE_USDC,
  FLAG402_PAYTO,
  PREFLIGHT_MAX_USD,
} from "./constants.mjs";
import { makeSellerSelector, selectPreflightRequirements, PaymentPolicyError } from "./policy.mjs";

const REGISTERED_NETWORKS = Object.freeze([BASE_NETWORK]);

export function preflightClientConfig(account) {
  if (!account) {
    throw new PaymentPolicyError("preflight client requires a signer account");
  }
  return {
    schemes: REGISTERED_NETWORKS.map((network) => ({
      network,
      client: new ExactEvmScheme(account),
    })),
    spendControls: { maxAmountPerPayment: PREFLIGHT_MAX_USD },
    paymentRequirementsSelector: selectPreflightRequirements,
  };
}

export function createPreflightFetch(account, fetchImpl = fetch) {
  return wrapFetchWithPaymentFromConfig(fetchImpl, preflightClientConfig(account));
}

/**
 * Separate client for paying an unknown seller AFTER a preflight pass.
 * Requires an explicit USD or atomic cap and an explicit payTo allowlist.
 * Throws if those are missing, if the cap is the SDK default "$1", or if
 * any network other than Base is requested.
 *
 * The CLI does not call this. It exists so a later paid path cannot quietly
 * reuse the preflight client or fall back to an uncapped SDK default.
 */
export function sellerClientConfig(account, { maxAmountPerPayment, payTo, maxAtomic, network, asset } = {}) {
  if (!account) {
    throw new PaymentPolicyError("seller client requires a signer account");
  }
  if (network && network !== BASE_NETWORK) {
    throw new PaymentPolicyError(
      `seller client may only register ${BASE_NETWORK}, got ${network}`,
    );
  }
  if (!payTo) {
    throw new PaymentPolicyError("seller client requires an explicit allowlisted payTo");
  }
  if (String(payTo).toLowerCase() === FLAG402_PAYTO.toLowerCase()) {
    // Paying Flag402 again is a different product call, not "the unknown seller".
    throw new PaymentPolicyError(
      "seller client payTo must be the unknown seller, not Flag402's preflight payTo",
    );
  }
  const usdCap = maxAmountPerPayment;
  const hasUsdCap = typeof usdCap === "string" && /^\$\d+(\.\d+)?$/.test(usdCap);
  const hasAtomic = maxAtomic !== undefined && maxAtomic !== null;
  if (!hasUsdCap && !hasAtomic) {
    throw new PaymentPolicyError(
      "seller client requires an explicit maxAmountPerPayment (e.g. \"$0.01\") or maxAtomic",
    );
  }
  if (usdCap === "$1" || usdCap === false) {
    throw new PaymentPolicyError("seller client refuses the SDK default $1 cap and spendControls: false");
  }
  const atomic = hasAtomic
    ? (typeof maxAtomic === "bigint" ? maxAtomic : BigInt(maxAtomic))
    : dollarsToAtomic(usdCap);
  return {
    schemes: [{ network: BASE_NETWORK, client: new ExactEvmScheme(account) }],
    spendControls: { maxAmountPerPayment: hasUsdCap ? usdCap : atomicToUsd(atomic) },
    paymentRequirementsSelector: makeSellerSelector({
      payTo,
      maxAtomic: atomic,
      network: BASE_NETWORK,
      asset: asset ?? BASE_USDC,
    }),
  };
}

export function createSellerFetch(account, policy, fetchImpl = fetch) {
  return wrapFetchWithPaymentFromConfig(fetchImpl, sellerClientConfig(account, policy));
}

function dollarsToAtomic(usd) {
  const m = String(usd).match(/^\$(\d+)(?:\.(\d{1,6}))?$/);
  if (!m) throw new PaymentPolicyError(`cannot parse USD cap: ${usd}`);
  const whole = BigInt(m[1]);
  const frac = (m[2] ?? "").padEnd(6, "0");
  return whole * 1000000n + BigInt(frac || "0");
}

function atomicToUsd(atomic) {
  const whole = atomic / 1000000n;
  const frac = (atomic % 1000000n).toString().padStart(6, "0").replace(/0+$/, "");
  return frac ? `$${whole}.${frac}` : `$${whole}`;
}

export function registeredNetworks() {
  return [...REGISTERED_NETWORKS];
}
