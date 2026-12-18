# Stellar Preflight

Check before you sign. Stellar payments settle in about five seconds and cannot be reversed.
Preflight reads public Horizon data and stops the payment before a wallet or an agent signs it.

Live demo: https://goodluckigweze.github.io/stellar-preflight/

## The problem

Stellar has failure modes other chains do not:

- Anyone can issue an asset called USDC. 393 accounts do. Only one is Circle.
  10,994 accounts bought impersonator tickers in August 2026 data.
- Exchanges require a memo to credit the right user (SEP-29). Forget it and funds strand.
- An account must opt in with a trustline before it can hold an issued asset.
- One wrong character in a copied address sends money to a stranger, finally, in five seconds.

A standalone checker website is weak, nobody will detour to scan an address.
So Preflight is built to live inside the send flow: one engine, three surfaces.

## One engine, three surfaces

1. Demo wallet (this repo, GitHub Pages). A testnet wallet generated in your browser,
   funded by Friendbot. Preflight runs inside the send screen. Red blocks signing,
   amber needs an explicit confirm, green signs and sends on testnet.
2. MCP tool for agents. `check_payment` over stdio. An agent calls it before signing.
   Red means stop, no human needed.
3. SDK for wallets. One function, `checkPayment`, in the send flow.
   There is no global Stellar switch, each wallet integrates once. Freighter and others
   can adopt it without trusting a server, the checks run locally against Horizon.

## What it checks

- Address checksum, catches bad copy paste
- Fake ticker: known code, wrong issuer (USDC, EURC registry, per network)
- Memo required (SEP-29 `config.memo_required`) and memo missing
- Trustline exists, authorized, limit covers the amount
- Destination funded, or account creation warning for 1+ XLM
- Issuer flags: auth required, clawback, home domain
- Receiver XLM reserve headroom
- Sender balance covers the amount, when source is known

Every check returns evidence and the exact fix. Verdict is green, amber or red.

## Trust model

Read only. Public data. Open source. The checker never sees a secret key,
cannot move funds, and has no send button. The demo wallet secret is generated
in the browser, kept in memory only, and gone on refresh. Testnet only.

## Run it

```bash
npm test          # engine tests, mocked Horizon
npm run mcp       # MCP server on stdio
npm run seed      # seed fresh testnet cases, writes seed.json
```

Demo page is static. Open `index.html` through any static server, or use the live link above.
Hosting is GitHub Pages because the app is static and talks to Horizon from the browser.
No backend, no Codespace, nothing to keep awake.

## Testnet proof

Seeded accounts are in `seed.json`, funded by Friendbot on 2026-12-18:
issuer, exchange style account, friend without trustline, good receiver, sender.
The MCP fake USDC case was verified live against testnet Horizon on 2026-12-18
and returned red with the fake issuer evidence.

Honest limit: the first seed run timed out on Horizon submit after funding,
so the memo required flag, USDX trustlines and the green payment transaction
are pending a rerun of `npm run seed`. The script is in the repo and resumable
by design, it creates fresh accounts each run and never writes secret keys.

## Judging map

- Working product: live demo wallet, seeded cases, MCP tool verified live, tests green.
- Innovation: preflight inside the send flow for humans and agents, Stellar specific checks.
- Market fit: every wallet user, merchant, payroll team and payment agent on Stellar.
- Code quality: one dependency free engine, mocked tests, honest limits stated.

## Decisions and tradeoffs

- Classic Stellar transactions, not a Soroban contract. The pain is at signing time,
  a contract cannot stop a bad payment. Transaction hashes and seeded accounts are the proof.
- Known issuer registry is small and explicit instead of a trust score. A wrong registry
  entry is worse than none, so only Circle USDC and EURC ship by default.
- Amber never auto blocks. Account creation and clawback are legitimate, the human decides.
- Failure mode chosen: if Horizon is unreachable the verdict is amber with a retry fix,
  never a silent green.

Built for Stellar Hacks: Full Orbit, deadline 29 Dec 2026.
Design sources: hackathon design system, Color Hunt and Huemint palette,
Archivo and IBM Plex Mono type, Animista easing, Laws of UX hierarchy.
