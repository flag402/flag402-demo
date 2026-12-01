import {
  BASE_NETWORK,
  BASE_USDC,
  FLAG402_PAYTO,
  PREFLIGHT_MAX_ATOMIC,
} from "../src/constants.mjs";
import { selectPreflightRequirements } from "../src/policy.mjs";

export const OTHER_PAYTO = "0x000000000000000000000000000000000000dEaD";
export const SELLER_PAYTO = "0x1111111111111111111111111111111111111111";
export const POLYGON_NETWORK = "eip155:137";
export const ETHEREUM_NETWORK = "eip155:1";
export const ARC_NETWORK = "eip155:5042002";

export function accept({
  scheme = "exact",
  network = BASE_NETWORK,
  amount = PREFLIGHT_MAX_ATOMIC.toString(),
  asset = BASE_USDC,
  payTo = FLAG402_PAYTO,
  extra = { name: "USD Coin", version: "2" },
} = {}) {
  return { scheme, network, amount, asset, payTo, maxTimeoutSeconds: 120, extra };
}

/** Shape taken from the unpaid production /preflight 402 on 30 Nov 2026 (amount/payTo/network/asset only). */
export function liveShapedPreflightAccept() {
  return accept({
    network: "eip155:8453",
    amount: "10000",
    asset: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
    payTo: "0x662985573548561855F16a8fD0b074Bc61232311",
  });
}

export function mockPaymentRequiredCases() {
  return [
    {
      name: "valid Flag402 preflight offer ($0.01, Base, allowlisted payTo)",
      run: () => selectPreflightRequirements(2, [liveShapedPreflightAccept()]),
    },
    {
      name: "wrong payTo",
      run: () => selectPreflightRequirements(2, [accept({ payTo: OTHER_PAYTO })]),
    },
    {
      name: "amount above cap ($0.010001)",
      run: () => selectPreflightRequirements(2, [accept({ amount: "10001" })]),
    },
    {
      name: "amount at the SDK default cap ($1)",
      run: () => selectPreflightRequirements(2, [accept({ amount: "1000000" })]),
    },
    {
      name: "wrong network (Ethereum mainnet)",
      run: () => selectPreflightRequirements(2, [accept({ network: ETHEREUM_NETWORK })]),
    },
    {
      name: "Polygon offer (eip155:137)",
      run: () => selectPreflightRequirements(2, [accept({ network: POLYGON_NETWORK })]),
    },
    {
      name: "Arc offer (eip155:5042002)",
      run: () => selectPreflightRequirements(2, [accept({ network: ARC_NETWORK })]),
    },
    {
      name: "wrong asset",
      run: () =>
        selectPreflightRequirements(2, [
          accept({ asset: "0x0000000000000000000000000000000000000001" }),
        ]),
    },
    {
      name: "first offer is Polygon, second is a valid Flag402 preflight offer",
      run: () =>
        selectPreflightRequirements(2, [
          accept({ network: POLYGON_NETWORK }),
          liveShapedPreflightAccept(),
        ]),
    },
    {
      name: "no acceptable options (wrong payTo and over cap)",
      run: () =>
        selectPreflightRequirements(2, [
          accept({ payTo: OTHER_PAYTO }),
          accept({ amount: "999999" }),
        ]),
    },
  ];
}

export const MOCK_PREFLIGHT_REPORTS = {
  pass: {
    target: "https://seller.example/paid",
    verdict: "pass",
    score: 10,
    summary: "MOCKED pass fixture",
    checks: [{ id: "http_402", status: "pass", detail: "Returned 402 Payment Required" }],
    timestamp: "2026-11-30T00:00:00.000Z",
  },
  warn: {
    target: "https://seller.example/paid",
    verdict: "warn",
    score: 90,
    summary: "MOCKED warn fixture",
    checks: [
      {
        id: "legitimacy",
        status: "warn",
        detail: "Realness: concentrated (mocked)",
      },
    ],
    timestamp: "2026-11-30T00:00:00.000Z",
  },
  fail: {
    target: "https://seller.example/paid",
    verdict: "fail",
    score: 100,
    summary: "MOCKED fail fixture",
    checks: [{ id: "sanctions", status: "fail", detail: "mocked fail" }],
    timestamp: "2026-11-30T00:00:00.000Z",
  },
};
