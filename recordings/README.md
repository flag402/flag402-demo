# Recordings

`unpaid-and-mocked.transcript.txt` and `unpaid-and-mocked.svg` are a scripted
terminal recording of the unpaid demo flow, captured on 30 November 2026
at 4:22 PM Eastern.

- Part 1 (`--inspect`) is a **live unpaid** GET of production `/preflight` plus
  an unpaid GET of the sample seller URL. It is not mocked.
- Part 2 (`--mocked`) is **explicitly mocked**: fixture 402 offers and fixture
  preflight reports. No network calls.
- Part 3 (`npm test`) is unit tests against those fixtures (33 / 33). The suite had 33 tests when this was recorded; it has 38 now.

No private keys were loaded. No payments were made. The SVG is a static
rendering of the same transcript, not a live tty capture.
