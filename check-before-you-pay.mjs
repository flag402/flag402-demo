#!/usr/bin/env node
/**
 * Flag402 "check before you pay" demo.
 *
 * Default modes make no payment and need no private key:
 *   node check-before-you-pay.mjs --inspect
 *   node check-before-you-pay.mjs --dry-run
 *   node check-before-you-pay.mjs --mocked
 *
 * This program does not pay an unknown seller. A paid /preflight call is
 * left unimplemented so this demo cannot spend mainnet USDC. See README.md.
 */
import { decideFromReport } from "./src/decide.mjs";
import {
  formatInspectResult,
  inspectPreflightOffer,
  inspectSellerOffer,
} from "./src/inspect.mjs";
import { SAMPLE_SELLER_URL } from "./src/constants.mjs";
import { MOCK_PREFLIGHT_REPORTS, mockPaymentRequiredCases } from "./src/fixtures.mjs";

const args = process.argv.slice(2);

function hasFlag(name) {
  return args.includes(name);
}

function optValue(name, fallback) {
  const i = args.indexOf(name);
  if (i >= 0 && args[i + 1] && !args[i + 1].startsWith("--")) return args[i + 1];
  return fallback;
}

function usage(code = 2) {
  console.error(`Flag402 check-before-you-pay demo (no payments)

Usage:
  node check-before-you-pay.mjs --inspect [--url SELLER] [--expected-price 0.01]
  node check-before-you-pay.mjs --dry-run  [--url SELLER] [--expected-price 0.01]
  node check-before-you-pay.mjs --mocked

  --inspect / --dry-run  Unpaid GET of the live production /preflight 402.
                         Applies the $0.01 cap, Base-only network, and payTo
                         allowlist. Optionally also GETs the seller URL unpaid.
                         No private key is used. No payment is made.

  --mocked               Walk through cap/allowlist refusals and a decision
                         against fixture reports. Clearly labeled as mocked.
                         No network calls. No payment.

  --json                 Print machine-readable JSON instead of text.

Paid mainnet calls are not available in this demo.
`);
  process.exit(code);
}

if (hasFlag("--help") || hasFlag("-h")) usage(0);

const INSPECT = hasFlag("--inspect") || hasFlag("--dry-run");
const MOCKED = hasFlag("--mocked") || hasFlag("--demo-mocked");
const JSON_OUT = hasFlag("--json");
const ALSO_SELLER = !hasFlag("--no-seller-inspect");

if (hasFlag("--confirm-paid") || hasFlag("--confirm-paid-preflight") || hasFlag("--pay")) {
  console.error(
    "Refusing to pay. This demo has no paid path. Use --inspect, --dry-run, or --mocked.",
  );
  process.exit(2);
}

if (MOCKED && INSPECT) {
  console.error("Use either --mocked or --inspect/--dry-run, not both.");
  process.exit(2);
}

if (!INSPECT && !MOCKED) usage(2);

function print(obj, text) {
  if (JSON_OUT) console.log(JSON.stringify(obj, null, 2));
  else console.log(text);
}

if (MOCKED) {
  const cases = mockPaymentRequiredCases();
  const policyResults = cases.map((c) => {
    try {
      const selected = c.run();
      return { name: c.name, ok: true, selected };
    } catch (e) {
      return { name: c.name, ok: false, error: e.message };
    }
  });
  const decisions = Object.entries(MOCK_PREFLIGHT_REPORTS).map(([name, report]) => ({
    name,
    report: { verdict: report.verdict, score: report.score, summary: report.summary },
    decision: decideFromReport(report),
  }));
  const out = {
    mode: "mocked",
    paid: false,
    label: "MOCKED — fixture 402s and reports; no live network calls and no payment",
    policyResults,
    decisions,
    note: "If a live report's verdict were pass, this demo would still stop here. Paying the seller would require a separate client with its own explicit cap and allowlisted payTo.",
  };
  const text = [
    "=== MOCKED walkthrough (no network, no payment, no keys) ===",
    "",
    "1) Cap / allowlist / network policy on fixture 402 offers:",
    ...policyResults.map((r) =>
      r.ok
        ? `  PASS  ${r.name}`
        : `  REFUSE ${r.name}\n        ${r.error}`,
    ),
    "",
    "2) Example decision policy on fixture preflight reports:",
    ...decisions.map(
      (d) =>
        `  ${d.name}: verdict=${d.report.verdict} score=${d.report.score} -> paySeller=${d.decision.paySeller} (${d.decision.reason})`,
    ),
    "",
    "This demo stops at the decision. It never reuses an uncapped x402 client",
    "and it never pays the unknown seller.",
  ].join("\n");
  print(out, text);
  process.exit(0);
}

const sellerUrl = optValue("--url", SAMPLE_SELLER_URL);
const expectedPrice = optValue("--expected-price", "0.01");

try {
  const preflight = await inspectPreflightOffer({ sellerUrl, expectedPrice });
  let seller = null;
  if (ALSO_SELLER) {
    try {
      seller = await inspectSellerOffer({ sellerUrl });
    } catch (e) {
      seller = { ok: false, paid: false, sellerUrl, error: e.message };
    }
  }
  const out = {
    mode: "inspect",
    paid: false,
    preflight,
    sellerInspect: seller,
    next: {
      paySeller: false,
      reason: "dry-run / inspect only; no preflight payment was made, so there is no live verdict",
      wouldDo: "A paid /preflight call is intentionally not implemented in this demo. After a live verdict, the example policy pays the seller only on pass, and only with a separate capped client — and this demo still stops at that decision.",
    },
  };
  const text = [
    "=== Unpaid inspect of live production /preflight (no payment, no key) ===",
    formatInspectResult(preflight),
    "",
    seller
      ? [
          "=== Unpaid inspect of the seller URL (optional, no payment) ===",
          `seller: ${seller.sellerUrl}`,
          `status: ${seller.status ?? "n/a"}`,
          seller.accepts
            ? `offers: ${seller.accepts.map((a) => `${a.network} ${a.amountAtomic} to ${a.payTo}`).join("; ")}`
            : null,
          seller.note ?? seller.error ?? seller.bodyPreview ?? null,
        ]
          .filter(Boolean)
          .join("\n")
      : null,
    "",
    "No payment was made. This demo stops here.",
  ]
    .filter((x) => x !== null)
    .join("\n");
  print(out, text);
} catch (e) {
  if (JSON_OUT) {
    console.log(JSON.stringify({ ok: false, paid: false, error: e.message }, null, 2));
  } else {
    console.error(`inspect failed (no payment was made): ${e.message}`);
  }
  process.exit(1);
}
