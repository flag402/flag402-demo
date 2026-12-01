/**
 * Example sketch of a capped preflight client. Not a runnable paid client.
 *
 * - Registers eip155:8453 only, not eip155:*.
 * - Caps /preflight at $0.01 and allowlists Flag402's production payTo
 *   plus official Base USDC (the SDK default cap is $1).
 * - Does not reuse that client to pay an unknown seller. A seller payment
 *   would need createSellerClient with its own cap and allowlist, only
 *   after preflight says the offer is OK. This file stops at the decision.
 *
 * This file does not make a paid call.
 */
import { wrapFetchWithPaymentFromConfig } from "@x402/fetch";
import { ExactEvmScheme } from "@x402/evm";
import { privateKeyToAccount } from "viem/accounts";
import { preflightClientConfig } from "../src/client.mjs";
import { decideFromReport } from "../src/decide.mjs";
import { buildPreflightUrl } from "../src/inspect.mjs";
import { SAMPLE_SELLER_URL } from "../src/constants.mjs";

export function buildCappedPreflightFetch(privateKey) {
  const account = privateKeyToAccount(privateKey);
  // preflightClientConfig already registers only Base, caps at $0.01,
  // and allowlists Flag402's payTo. It does not return an uncapped client.
  return wrapFetchWithPaymentFromConfig(fetch, preflightClientConfig(account));
}

export async function checkBeforeYouPay(fetchWithPayment, sellerUrl = SAMPLE_SELLER_URL, expectedPrice = "0.01") {
  const url = buildPreflightUrl(sellerUrl, { expectedPrice, method: "GET" });
  const response = await fetchWithPayment(url, { method: "GET" });
  if (!response.ok) {
    throw new Error(`preflight HTTP ${response.status}`);
  }
  const report = await response.json();
  const decision = decideFromReport(report);
  // Stop here. Do not pay the seller with this client.
  return { paySeller: decision.paySeller, reason: decision.reason, report };
}
