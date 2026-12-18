# Stellar Preflight

Built for agents first. Wallet developers second. Humans do not come here to scan an address.

Stellar payments settle in about five seconds and cannot be reversed.
Preflight is a check an agent calls before signing, and a function a wallet
developer adds inside the send screen. It reads public Horizon data and stops
a bad payment before signing: fake asset issuer, missing exchange memo,
missing trustline, bad copy paste address.

The demo wallet on the live page is proof only. It is not a wallet for people
to adopt, and this is not a standalone checker website. It exists so judges
and developers can see the exact check an agent or wallet would run.

Live proof demo: https://goodluckigweze.github.io/stellar-preflight/

## The problem

Stellar has failure modes other chains do not:

- Anyone can issue an asset called USDC. 393 accounts do. Only one is Circle.
  10,994 accounts bought impersonator tickers in August 2026 data.
- Exchanges require a memo to credit the right user (SEP-29). Forget it and funds strand.
- An account must opt in with a trustline before it can hold an issued asset.
- One wrong character in a copied address sends money to a stranger, finally, in five seconds.

A standalone checker website is weak, nobody will detour to scan an address.
So Preflight is made for agents first, then wallet developers. The check has
to run inside the flow that is about to sign, not on a separate website.

## Who it is for, in order

1. Agents, first. MCP tool `check_payment` over stdio. An agent that pays on
   Stellar calls it before signing. Red means stop and report the fix.
   Amber means warn. Green means sign. No human detour, no website visit.
2. Wallet developers, second. One SDK function, `checkPayment`, called inside
   the wallet send screen before the sign prompt. There is no global Stellar
   switch, each wallet integrates once. Freighter and others can adopt it
   without trusting a server, the checks run locally against Horizon.
3. Demo wallet, proof only. A testnet wallet generated in your browser and
   funded by Friendbot, so you can tap the seeded cases and watch red block
   signing. It is evidence the engine works, not a product for humans.

## Add it to an agent

Add `mcp/server.mjs` to the MCP config and set one rule for the agent:
call `check_payment` before signing any Stellar payment, red means stop.

## Add it to a wallet, three steps

1. Copy `src/engine.js` in. One file, no dependencies, read only.
   It never sees a secret key and cannot move funds.
2. When the user taps Send, call `checkPayment` with what they typed:
   destination, asset, issuer, amount, memo, network, source.
3. Act on the colour. Red blocks signing and shows the fix.
   Amber shows the warning and lets the user confirm. Green signs as normal.

```js
import { checkPayment } from "./src/engine.js";

const r = await checkPayment({
  destination, assetCode: "USDC", issuer,
  amount: "100", memo, network: "mainnet", source
});
if (r.verdict === "red") blockSigning(r.checks);
```

Honest limit: there is no global Stellar switch. Each wallet adds this once.
Nobody can force Freighter or any other wallet to adopt it. That is why agents
come first: an agent owner can add the MCP tool today, no wallet permission needed.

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
The seed finish ran on 2026-12-18 and every setup transaction landed on testnet:

- Memo required flag: `05f7f70d67f1119bde6fcb41b2bf1a35d437ae2a5ffc6b5f59f62c96b1c0fbc2`
- USDX issued: `63ed766fe184fcebea8ba4e13e448e50bfe4b178d39c7b47968d370764b3367c`
- Green proof payment, 25 USDX with memo: `af0bc1137f4cb9e79663b15454a339710613e3808ce4e99b6223710fa4d8663a`

All five demo presets were then verified live against testnet Horizon:
exchange deposit without memo red, fake USDC red, real USDC with no trustline red,
correct payment green, typo address red. The same payment with a memo added
returns green, so the warning clears when the user fixes the problem.

Honest limit: testnet accounts are throwaway and Friendbot funded. The seed
script creates fresh accounts each run, retries a lost Horizon response by
checking the transaction hash before rebuilding, and never writes secret keys.

## Judging map

- Working product: MCP tool verified live, SDK function, seeded proof demo, tests green.
- Innovation: preflight inside the signing flow, agents first, Stellar specific checks.
- Market fit: payment agents on Stellar first, wallet developers second. Humans benefit
  inside their own wallet or through their agent, never by visiting a checker site.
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
