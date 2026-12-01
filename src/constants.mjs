// Flag402 production /preflight payment policy.
// These values are public (payTo, USDC contract, price) and are not secrets.

/** Base mainnet CAIP-2 network. The only network this demo registers. */
export const BASE_NETWORK = "eip155:8453";

/** Flag402 production payTo (USDC on Base). */
export const FLAG402_PAYTO = "0x662985573548561855F16a8fD0b074Bc61232311";

/** Official Circle USDC on Base. */
export const BASE_USDC = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";

/** $0.01 USDC (6 decimals), the /preflight price and this client's hard cap. */
export const PREFLIGHT_MAX_ATOMIC = 10000n;

/** Matching spendControls value for @x402/fetch (SDK default is "$1"). */
export const PREFLIGHT_MAX_USD = "$0.01";

export const PREFLIGHT_URL = "https://api.cifr.solutions/preflight";
export const OPENAPI_URL = "https://api.cifr.solutions/openapi.json";
export const DOCS_URL = "https://cifr.solutions/docs/";

/** OpenAPI sample target. Not an endorsement. */
export const SAMPLE_SELLER_URL = "https://api.onesource.io/api/chain/block-number";

export const UA = "Flag402PreflightDemo/0.1";

export const KEY_ENV_VARS = ["FLAG402_PRIVATE_KEY", "EVM_PRIVATE_KEY"];
