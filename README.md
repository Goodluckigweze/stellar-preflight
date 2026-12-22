# Stellar Preflight

![Live preview](https://img.shields.io/badge/live%20preview-GitHub%20Pages-f5c518)
![Tests](https://img.shields.io/badge/engine%20tests-6%20of%206-2e7d32)
![Network](https://img.shields.io/badge/proof-Stellar%20testnet-141310)
![Custody](https://img.shields.io/badge/custody-none%2C%20read%20only-141310)
[![M8ven Score](https://m8ven.ai/badge/mcp/goodluckigweze-stellar-preflight-ahqe24?v=c411ece1bd74002430614e94b285a809)](https://m8ven.ai/mcp/goodluckigweze-stellar-preflight-ahqe24?s=readme)

A safety SDK for Stellar wallets. One check inside the send screen, so every
user of that wallet is warned before signing a bad payment. Agents second,
same engine over MCP. Live preview below is the proof.

Stellar payments settle in about five seconds and cannot be reversed.
Preflight is a small read only SDK a wallet developer adds once, inside the
send screen their users already trust. From that moment, every person using
that wallet gets warned before signing: fake USDC issuer, missing exchange
memo, missing trustline, bad copy paste address. Nobody detours to a checker
website. The warning appears where the money is, in the wallet they already use.

Agents on Stellar get the same engine as an MCP tool, so an agent stops
itself before signing too. Humans hold most Stellar money,
and humans live inside wallets.

Live preview, feel it inside a wallet: https://goodluckigweze.github.io/stellar-preflight/

The preview wallet is not a product to adopt. It exists so developers
and users can tap the seeded cases and feel exactly what their wallet would
show after a developer adds the SDK: red blocks signing, amber warns, green signs.

## The problem

Stellar has failure modes other chains do not:

- Anyone can issue an asset called USDC. 393 accounts do. Only one is Circle.
  10,994 accounts bought impersonator tickers in August 2026 data.
- Exchanges require a memo to credit the right user (SEP-29). Forget it and funds strand.
- An account must opt in with a trustline before it can hold an issued asset.
- One wrong character in a copied address sends money to a stranger, finally, in five seconds.

A standalone checker website is weak, nobody will detour to scan an address.
So Preflight goes where the signing happens. Wallet developers first, because
one integration protects every user of that wallet at once. Agents second,
because agents sign payments too and need the same guard. The check has to
run inside the flow that is about to sign, not on a separate website.

## Who it is for, in order

1. Wallet developers, first. One SDK function, `checkPayment`, called inside
   the wallet send screen before the sign prompt. Copy in one file, call it
   with what the user typed, act on the colour. Every user who installed that
   wallet then gets the warning automatically, no extra app, no website visit,
   no trust in a server: checks run locally against public Horizon data.
   Honest limit: there is no global Stellar switch and users cannot bolt this
   onto Freighter themselves. Each wallet integrates once. But one developer
   decision protects their whole user base at once.
2. Agents, second. MCP tool `check_payment`. An agent that pays on Stellar
   calls it before signing. Red means stop and report the fix. Amber means
   warn. Green means sign. Same engine, same verdicts. Agent owners can add
   this today without waiting for a wallet.
   The tool runs over stdio. That is not a spelling error. Stdio is short
   for standard input and standard output, the plain local channel programs
   use to talk to each other on the same machine. The agent host starts the
   tool, sends it a payment to check, and reads the verdict back. No server
   to host, no port to open, no account to create.
3. Live preview, proof. A testnet wallet generated in your browser and funded
   by Friendbot, so anyone can tap the seeded cases and watch red block
   signing. It is evidence the SDK works inside a send screen, not a wallet
   for people to adopt.

## Install the package

No token needed. Install straight from the public repo:

```bash
npm install github:Goodluckigweze/stellar-preflight
```

Then import it:

```js
import { checkPayment } from "@goodluckigweze/stellar-preflight";
```

Also published on GitHub Packages as `@goodluckigweze/stellar-preflight`.
GitHub Packages asks for a token even for public packages, so that route
needs two lines in your project `.npmrc`, with your own GitHub token:

```text
@goodluckigweze:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=YOUR_GITHUB_TOKEN
```

Then `npm install @goodluckigweze/stellar-preflight` works the same.

The package has no runtime dependencies. It ships the check engine and
the MCP server, which also runs as the `stellar-preflight-mcp` command.
Copying `src/engine.js` into a wallet works just as well, see below.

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

That is the whole integration. No popup aggregator, no redirect, no new
screen for users to learn. The verdict renders inside the wallet's own send
screen, in the wallet's own style, and appears for anyone who installed and
uses that wallet.

Honest limit: there is no global Stellar switch. Each wallet adds this once,
and nobody can force Freighter or any other wallet to adopt it. Users cannot
add it themselves. An agent owner can add the guard today,
no wallet permission needed.

## Add it to an agent

Add `mcp/server.mjs` to the MCP config and set one rule for the agent:
call `check_payment` before signing any Stellar payment, red means stop.
The config starts the tool locally and talks to it over stdio, standard
input and output. Nothing is hosted and no keys are shared with it.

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
cannot move funds, and has no send button. The preview wallet secret is generated
in the browser, kept in memory only, and gone on refresh. Testnet only.

## Run it

```bash
npm test          # engine tests, mocked Horizon
npm run mcp       # MCP tool, talks over stdio (standard input and output)
npm run seed      # seed fresh testnet cases, writes seed.json
npm run proof     # expanded proof run, writes proof.json
node scripts/demo-wallet-sdk.mjs  # copied wallet code, running
node scripts/demo-agent.mjs       # named demo agent stops on red
```

Demo page is static. Open `index.html` through any static server, or use the live link above.
Hosting is GitHub Pages because the app is static and talks to Horizon from the browser.
No backend, no Codespace, nothing to keep awake.

## Testnet proof

Two runs, thirteen transactions, every one verified successful on Horizon.
Seeded accounts are in `seed.json`. The expanded proof run is in `proof.json`,
re-run any time with `npm run proof`. Fresh throwaway accounts each run,
funded free by Friendbot, secret keys in memory only and never written.

Seed run, 18 Dec 2026, the accounts the live preview presets read:

- Seed: memo required flag: `05f7f70d67f1119bde6fcb41b2bf1a35d437ae2a5ffc6b5f59f62c96b1c0fbc2`
- Seed: receiver trustline: `db433ed6bc2072f7ec0da02afad38c7d6ba60aa7fae8f60318036d109b0bdfc3`
- Seed: sender trustline: `68dcff95b99f308019ea99a7b39dd798bce86f8f220f0af9518b1930dbcdb3a4`
- Seed: USDX issued: `63ed766fe184fcebea8ba4e13e448e50bfe4b178d39c7b47968d370764b3367c`
- Seed: green payment 25 USDX with memo: `af0bc1137f4cb9e79663b15454a339710613e3808ce4e99b6223710fa4d8663a`

Expanded proof run, 18 Dec 2026 17:18 UTC, fresh accounts:

- Proof run: memo required flag: `b5ddc14d2814452a4ab73d5f7651dac94bc16f92e08adbc859ffa759a79a9953`
- Proof run: issuer clawback flag: `2e7eea8878bdf6c2fb402167e1b48d28427ebfa261207033cece030b70698d36`
- Proof run: receiver trustline: `b94ef8338a8c496279cef565a1a5e38738716cca5aac2fb4aac9920cdc694df7`
- Proof run: payer trustline: `5556b656171ebbb23179010a31a8c57438f0b4ff88badb8be40d44ff5657dea6`
- Proof run: USDX issued: `727e4ccf1dfceb0d4c17034d55e736fee89219f286c714e7b7fe32306a86c134`
- Proof run: exchange payment WITH memo landed: `ccd29d83feca49633edb9fee94cbc261fa957348384cef24d8a6f4cd4f537474`
- Proof run: USDX payment landed: `b6dcd20a3a36e1cc9ca5262935833da901ddf347cd3af6e9195e5678088faa79`
- Proof run: new account creation landed: `aeda75c664d765e271778816c68816e89b60030dc0893d8869d553c92c565cf1`

Engine verdicts recorded in that same run, against those live accounts:
exchange deposit without memo red, same payment with memo green, fake USDC red,
real Circle USDC with no trustline red, typo address red, brand new account amber,
USDX from a clawback enabled issuer amber with the warning named. The warning
clears when the user fixes the problem, and amber never silently passes as green.

Agent proof, named and runnable: `node scripts/demo-agent.mjs` runs the
Stellar Preflight Demo Agent, a Node MCP client. It calls check_payment before
signing, gets red on the missing memo, and stops itself. With the memo added
it gets green. Wallet SDK proof: `node scripts/demo-wallet-sdk.mjs` runs the
copied code exactly as a wallet developer pastes it, red verdict, block signing.

Honest limit: testnet accounts are throwaway and Friendbot funded. The seed
script creates fresh accounts each run, retries a lost Horizon response by
checking the transaction hash before rebuilding, and never writes secret keys.

## Decisions and tradeoffs

- Classic Stellar transactions, not a Soroban contract. The pain is at signing time,
  a contract cannot stop a bad payment. Transaction hashes and seeded accounts are the proof.
- Known issuer registry is small and explicit instead of a trust score. A wrong registry
  entry is worse than none, so only Circle USDC and EURC ship by default.
- Amber never auto blocks. Account creation and clawback are legitimate, the human decides.
- Failure mode chosen: if Horizon is unreachable the verdict is amber with a retry fix,
  never a silent green.


MCP safety: check_payment is read only, non destructive, idempotent, bounded inputs.
