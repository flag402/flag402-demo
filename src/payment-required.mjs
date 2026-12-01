/**
 * Parse an x402 HTTP 402 PAYMENT-REQUIRED header (base64 JSON or raw JSON).
 * Never logs payment payloads or keys.
 */

export function parsePaymentRequiredHeader(headerValue) {
  if (!headerValue || typeof headerValue !== "string") {
    throw new Error("missing PAYMENT-REQUIRED header");
  }
  let pr;
  try {
    pr = JSON.parse(Buffer.from(headerValue, "base64").toString("utf8"));
  } catch {
    try {
      pr = JSON.parse(headerValue);
    } catch (e) {
      throw new Error(`PAYMENT-REQUIRED header was not JSON or base64 JSON: ${e.message}`);
    }
  }
  if (!pr || typeof pr !== "object") {
    throw new Error("PAYMENT-REQUIRED did not decode to an object");
  }
  const accepts = Array.isArray(pr.accepts) ? pr.accepts : [];
  return {
    x402Version: pr.x402Version,
    error: pr.error,
    resource: pr.resource,
    accepts,
    extensions: pr.extensions,
  };
}

export function parsePaymentRequiredResponse(res) {
  const hdr =
    res.headers.get("payment-required") ||
    res.headers.get("PAYMENT-REQUIRED") ||
    res.headers.get("Payment-Required");
  if (res.status !== 402) {
    throw new Error(`expected HTTP 402, got ${res.status}`);
  }
  if (!hdr) {
    throw new Error(`expected 402 with PAYMENT-REQUIRED, got ${res.status} and no header`);
  }
  return parsePaymentRequiredHeader(hdr);
}

export function normalizeRequirement(raw, x402Version) {
  if (!raw || typeof raw !== "object") {
    throw new Error("payment requirement is missing");
  }
  const amount = String(raw.amount ?? raw.maxAmountRequired ?? raw.value ?? "");
  return {
    x402Version: raw.x402Version ?? x402Version,
    scheme: raw.scheme,
    network: raw.network,
    payTo: raw.payTo,
    amount,
    asset: raw.asset,
    extra: raw.extra,
    raw,
  };
}

export function encodePaymentRequired({
  x402Version = 2,
  error = "Payment required",
  accepts,
  resource,
} = {}) {
  const body = { x402Version, error, accepts: accepts ?? [] };
  if (resource) body.resource = resource;
  return Buffer.from(JSON.stringify(body), "utf8").toString("base64");
}
