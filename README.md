# Flag402 `/preflight` demo: check before you pay

Flag402 by CIFR LLC. Not affiliated with or sponsored by the x402 project. support@cifr.solutions

An agent calls **GET or POST `https://api.cifr.solutions/preflight`** ($0.01 USDC on Base, network `eip155:8453`, no API key) **before** it pays an unknown x402 seller. The report includes a rule-based verdict (`pass`, `warn`, or `fail`). This demo inspects the unpaid 402, enforces a hard payment policy, and **stops at the decision**. It does not pay Flag402 or the seller.

This is a risk-signal helper, not a guarantee, and not a sanctions or AML compliance program. Data is informational, not financial advice.

## Limits

- **Payment:** USDC via x402 on Base only (`eip155:8453`). Price: $0.01 per successful `/preflight` call. Invalid input returns HTTP 400 and is not charged. Unpaid calls return HTTP 402.
- **No `chain` parameter** on `/preflight`.
- Seller history is read on the chain(s) the seller's 402 quotes, among Base, Polygon PoS, and Arc (about 1 hour, 25 hours, and 8 hours).
- **Last-hour buyer realness** comes from payments on Base.
- **Verdicts** are rule-based risk signals, not guarantees. Values: `pass`, `warn`, or `fail`.
- **OFAC coverage** is SDN digital-currency addresses only. A clear screen means no match on the SDN digital-currency addresses checked, with list metadata in the response when present. Not a sanctions or AML compliance program.

Docs: https://cifr.solutions/docs/. OpenAPI: https://api.cifr.solutions/openapi.json

## Payment policy

1. The x402 client registers **only** `eip155:8453`. Not `eip155:*`, Polygon, Arc, or any other network.
2. `/preflight` payments are capped at **$0.01** (10000 atomic USDC). The SDK default is $1; this demo sets the cap to $0.01 and keeps spend controls on.
3. The preflight client allowlists payTo `0x662985573548561855F16a8fD0b074Bc61232311` and official Base USDC `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913`, and refuses any other payTo, asset, scheme, or amount above the cap.
4. The demo does not reuse an uncapped client. It does not pay the seller. A later seller payment would have to use `createSellerFetch` / `sellerClientConfig` with its own explicit cap and allowlisted payTo, and only after preflight says the offer is OK.
5. A private key is read only from `FLAG402_PRIVATE_KEY`, `EVM_PRIVATE_KEY`, or `--key-file`. The conventional local filename is `flag402-private-key` (gitignored). A key file is opened once (`O_NOFOLLOW` where available); it must be a regular file and must not be group- or world-readable. On Windows, POSIX permission bits are unreliable, so key files are not used and the key must come from an environment variable. This demo's CLI does not load a key. The repo contains no real keys, and the loader does not print them.
6. Dependencies are pinned in `package-lock.json`.
7. `--inspect` and `--dry-run` make **no payment**. `--mocked` uses fixtures only.

## Run (unpaid only)

```bash
npm test
npm run inspect      # unpaid GET of the live production /preflight 402
npm run dry-run      # alias of --inspect
npm run mocked       # fixture walkthrough; no network
```

Optional: `node check-before-you-pay.mjs --inspect --url https://api.onesource.io/api/chain/block-number --expected-price 0.01`

`--inspect` / `--dry-run` also do an unpaid GET of the seller URL so you can see that offer. They do not pay it. Add `--no-seller-inspect` to skip that GET. `--json` prints JSON.

There is **no paid path**. `--confirm-paid` is refused.

## Layout

- `check-before-you-pay.mjs` - CLI
- `src/policy.mjs` - cap, allowlist, network checks
- `src/client.mjs` - Base-only capped preflight client; separate seller-client factory
- `src/decide.mjs` - example pass / warn / fail policy (not a guarantee)
- `src/fixtures.mjs` - mocked 402s and reports for `--mocked` and unit tests
- `test/` - unit tests with mocked 402s (wrong payTo, over cap, wrong network, Polygon offer, and others)
- `examples/corrected-skeleton.mjs` - example capped client sketch; still unpaid
- `recordings/` - terminal recording of the unpaid / mocked flow

Private keys stay in the environment or a file you supply. The conventional local filename is `flag402-private-key`. On Windows, use `FLAG402_PRIVATE_KEY` or `EVM_PRIVATE_KEY` only; key files are not accepted. Don't commit a private key.
