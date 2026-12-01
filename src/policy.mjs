/**
 * Hard payment policy for Flag402 /preflight.
 * Refuses any offer that is not exact USDC on Base, our payTo, and <= $0.01.
 * This is applied by the selector before any payload is signed.
 */
import {
  BASE_NETWORK,
  BASE_USDC,
  FLAG402_PAYTO,
  PREFLIGHT_MAX_ATOMIC,
} from "./constants.mjs";
import { normalizeRequirement } from "./payment-required.mjs";

export class PaymentPolicyError extends Error {
  constructor(message) {
    super(message);
    this.name = "PaymentPolicyError";
  }
}

function sameAddr(a, b) {
  return Boolean(a && b && String(a).toLowerCase() === String(b).toLowerCase());
}

/**
 * @param {object} req normalized or raw requirement
 * @param {object} [policy]
 */
export function assertAcceptableRequirement(req, policy = {}) {
  const label = policy.label ?? "402";
  const network = policy.network ?? BASE_NETWORK;
  const payTo = policy.payTo ?? FLAG402_PAYTO;
  const asset = policy.asset ?? BASE_USDC;
  const maxAtomic = policy.maxAtomic ?? PREFLIGHT_MAX_ATOMIC;
  const n = normalizeRequirement(req, req.x402Version);

  if (n.scheme !== "exact") {
    throw new PaymentPolicyError(`${label}: scheme is ${n.scheme ?? "(missing)"}, expected exact`);
  }
  if (n.network !== network) {
    throw new PaymentPolicyError(`${label}: network is ${n.network}, expected ${network}`);
  }
  if (!n.payTo || !sameAddr(n.payTo, payTo)) {
    throw new PaymentPolicyError(`${label}: payTo is ${n.payTo}, expected ${payTo}`);
  }
  if (!n.asset || !sameAddr(n.asset, asset)) {
    throw new PaymentPolicyError(`${label}: asset is ${n.asset}, expected official Base USDC`);
  }
  if (!/^\d+$/.test(n.amount)) {
    throw new PaymentPolicyError(`${label}: amount is not an integer atomic string: ${n.amount}`);
  }
  const amount = BigInt(n.amount);
  if (amount > maxAtomic) {
    throw new PaymentPolicyError(
      `${label}: amount ${n.amount} exceeds cap ${maxAtomic} atomic USDC`,
    );
  }
  return amount;
}

/**
 * Selector compatible with @x402/core SelectPaymentRequirements.
 * Re-checks every option and returns the single acceptable raw requirement
 * so the SDK can sign it. Refuses when more than one option is valid
 * (ambiguous) or when none are.
 */
export function selectPreflightRequirements(x402Version, accepts) {
  return selectRequirements(x402Version, accepts, {
    label: "preflight 402",
    network: BASE_NETWORK,
    payTo: FLAG402_PAYTO,
    asset: BASE_USDC,
    maxAtomic: PREFLIGHT_MAX_ATOMIC,
  });
}

export function selectRequirements(x402Version, accepts, policy) {
  if (!accepts?.length) {
    throw new PaymentPolicyError("No payment options in 402");
  }
  const errors = [];
  const valid = [];
  for (const a of accepts) {
    try {
      assertAcceptableRequirement({ ...a, x402Version }, policy);
      valid.push(a);
    } catch (e) {
      errors.push(e.message);
    }
  }
  if (valid.length === 1) return valid[0];
  if (valid.length > 1) {
    throw new PaymentPolicyError(
      `Aborting before sign: ambiguous 402 has ${valid.length} acceptable payment options`,
    );
  }
  throw new PaymentPolicyError(
    `Aborting before sign: no acceptable payment option (${errors.join("; ")})`,
  );
}

/**
 * Build a selector for a *separate* seller client. Requires an explicit
 * cap and allowlisted payTo; refuses to construct an uncapped selector.
 */
export function makeSellerSelector({ payTo, maxAtomic, network = BASE_NETWORK, asset = BASE_USDC }) {
  if (!payTo) {
    throw new PaymentPolicyError("seller policy requires an explicit allowlisted payTo");
  }
  if (maxAtomic === undefined || maxAtomic === null) {
    throw new PaymentPolicyError("seller policy requires an explicit maxAtomic cap");
  }
  const cap = typeof maxAtomic === "bigint" ? maxAtomic : BigInt(maxAtomic);
  if (cap <= 0n) {
    throw new PaymentPolicyError("seller policy cap must be a positive atomic amount");
  }
  const policy = { label: "seller 402", network, payTo, asset, maxAtomic: cap };
  return (x402Version, accepts) => selectRequirements(x402Version, accepts, policy);
}

export function summarizeRequirement(req, x402Version) {
  const n = normalizeRequirement(req, x402Version);
  let amountUsdc = null;
  if (/^\d+$/.test(n.amount)) {
    amountUsdc = Number(BigInt(n.amount)) / 1e6;
  }
  return {
    x402Version: n.x402Version,
    scheme: n.scheme,
    network: n.network,
    payTo: n.payTo,
    asset: n.asset,
    amountAtomic: n.amount,
    amountUsdc,
  };
}
