# DoraHacks submission pack, Stellar Hacks Full Orbit

Paste ready. Plain punctuation. No links inside the pitch text unless the form asks for them.

## Project name

Stellar Preflight

## One line

A safety SDK Stellar wallet developers add inside the send screen, so every user is warned before signing a bad payment.

## Pitch

Stellar payments settle in about five seconds and cannot be reversed. The mistakes are Stellar specific: fake USDC issuers, a missing exchange memo, a missing trustline, one wrong character in a copied address. A standalone checker website will not save anyone, because nobody detours to scan an address before sending.

Preflight goes where the signing happens. A wallet developer copies in one read only file, calls one function when the user taps Send, and acts on the colour. Red blocks signing and shows the exact fix. Amber warns and lets the user confirm. Green signs as normal. One developer decision protects every user of that wallet at once, inside the wallet they already trust.

Agents on Stellar get the same engine as an MCP tool, so an agent stops itself before signing too. The live preview is the proof: a testnet wallet in the browser with seeded cases, so judges can tap Exchange with no memo, watch signing block, add the memo, and watch it turn green.

No keys. No custody. The checker only reads public Horizon data and cannot move funds.

## What was built

- Wallet SDK: one dependency free engine file, one checkPayment function, verified live against Stellar testnet on seven seeded cases.
- Agent tool: MCP server with one check_payment tool, verified by command line. Missing memo returns red with a stop verdict.
- Live preview: static GitHub Pages page, throwaway testnet wallet funded by Friendbot, five seeded cases, red blocks signing in the send screen.
- Package: published on GitHub Packages as @goodluckigweze/stellar-preflight version 1.0.0, public, no runtime dependencies, MCP server included as a command.
- Tests: engine tests 6 of 6 green with mocked Horizon.

## Proof

Thirteen testnet transactions landed on 18 Dec 2026 across two runs, every one
verified successful on Horizon: memo required flags, trustlines, USDX issue,
a green payment with memo, an exchange payment with memo, an account creation
payment, and a clawback issuer flag. Full hashes are in seed.json, proof.json,
the README proof section and on the live page. Re-run with npm run proof.

Agent proof is named and runnable: node scripts/demo-agent.mjs runs the
Stellar Preflight Demo Agent, a Node MCP client that stops itself on red.
Wallet code proof: node scripts/demo-wallet-sdk.mjs.

Demo video: 71.5 seconds, live preview cases, copied wallet code running,
and the named demo agent stopping itself on red, with voiceover.

## Honest limits

There is no global Stellar switch. Each wallet integrates once, and users cannot bolt this onto an existing wallet themselves. That is exactly why the wallet SDK is the main angle and the agent tool is second: an agent owner can add the guard today, and one wallet integration protects a whole user base tomorrow.

## Links for the form fields

- Live preview: https://goodluckigweze.github.io/stellar-preflight/
- Repository: https://github.com/Goodluckigweze/stellar-preflight
- Package: https://github.com/Goodluckigweze/stellar-preflight/pkgs/npm/stellar-preflight
- Demo video file to upload: demo-video/stellar-preflight-demo.mp4
