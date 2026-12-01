import {
  PREFLIGHT_MAX_ATOMIC,
  PREFLIGHT_URL,
  SAMPLE_SELLER_URL,
  UA,
} from "./constants.mjs";
import { parsePaymentRequiredResponse } from "./payment-required.mjs";
import {
  PaymentPolicyError,
  assertAcceptableRequirement,
  selectPreflightRequirements,
  summarizeRequirement,
} from "./policy.mjs";

export function requestHeaders(extra = {}) {
  return { "user-agent": UA, accept: "application/json", ...extra };
}

export function buildPreflightUrl(sellerUrl, { expectedPrice, method, baseUrl } = {}) {
  const preflight = new URL(baseUrl ?? PREFLIGHT_URL);
  preflight.searchParams.set("url", sellerUrl);
  if (expectedPrice) preflight.searchParams.set("expectedPrice", expectedPrice);
  if (method) preflight.searchParams.set("method", method);
  return preflight.toString();
}

export async function inspectPreflightOffer({
  sellerUrl = SAMPLE_SELLER_URL,
  expectedPrice = "0.01",
  method,
  fetchImpl = fetch,
  baseUrl,
} = {}) {
  const url = buildPreflightUrl(sellerUrl, { expectedPrice, method, baseUrl });
  const res = await fetchImpl(url, {
    method: "GET",
    headers: requestHeaders(),
    redirect: "manual",
  });
  const parsed = parsePaymentRequiredResponse(res);
  const selected = selectPreflightRequirements(parsed.x402Version, parsed.accepts);
  const amount = assertAcceptableRequirement(selected, { label: "live preflight 402" });
  return {
    ok: true,
    mode: "inspect",
    paid: false,
    url,
    sellerUrl,
    status: res.status,
    x402Version: parsed.x402Version,
    accepts: parsed.accepts.map((a) => summarizeRequirement(a, parsed.x402Version)),
    selected: summarizeRequirement(selected, parsed.x402Version),
    capAtomic: PREFLIGHT_MAX_ATOMIC.toString(),
    policy: "accepted",
    amountAtomic: amount.toString(),
  };
}

export async function inspectSellerOffer({
  sellerUrl,
  fetchImpl = fetch,
} = {}) {
  if (!sellerUrl) throw new Error("sellerUrl is required");
  const res = await fetchImpl(sellerUrl, {
    method: "GET",
    headers: requestHeaders(),
    redirect: "manual",
  });
  if (res.status !== 402) {
    const text = await res.text().catch(() => "");
    return {
      ok: false,
      paid: false,
      sellerUrl,
      status: res.status,
      note: "seller did not return HTTP 402; preflight can still check this URL",
      bodyPreview: text.slice(0, 200),
    };
  }
  try {
    const parsed = parsePaymentRequiredResponse(res);
    return {
      ok: true,
      paid: false,
      sellerUrl,
      status: res.status,
      x402Version: parsed.x402Version,
      accepts: parsed.accepts.map((a) => summarizeRequirement(a, parsed.x402Version)),
      note: "unpaid seller 402 only; this demo does not pay the seller and does not apply Flag402's payTo allowlist to a third-party offer",
    };
  } catch (e) {
    return {
      ok: false,
      paid: false,
      sellerUrl,
      status: res.status,
      error: e.message,
    };
  }
}

export function formatInspectResult(result) {
  const lines = [];
  lines.push(`mode: ${result.mode ?? "inspect"} (no payment)`);
  if (result.url) lines.push(`preflight: ${result.url}`);
  if (result.sellerUrl) lines.push(`seller:   ${result.sellerUrl}`);
  lines.push(`status: ${result.status}`);
  if (result.policy) lines.push(`policy: ${result.policy}`);
  if (result.selected) {
    lines.push(`selected offer:`);
    lines.push(`  network: ${result.selected.network}`);
    lines.push(`  payTo:   ${result.selected.payTo}`);
    lines.push(`  asset:   ${result.selected.asset}`);
    lines.push(`  amount:  ${result.selected.amountAtomic} atomic (${result.selected.amountUsdc} USDC)`);
    lines.push(`  scheme:  ${result.selected.scheme}`);
  }
  if (result.capAtomic) lines.push(`cap: ${result.capAtomic} atomic USDC ($0.01)`);
  if (result.error) lines.push(`error: ${result.error}`);
  return lines.join("\n");
}

export { PaymentPolicyError };
