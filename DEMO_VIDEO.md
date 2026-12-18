# Demo video plan, Stellar Preflight

## What the hackathon asks

- Demo video is optional on DoraHacks, but judging is working product 30,
  innovation 25, market fit 25, code quality 20. Anything judges cannot
  confirm counts as not done, so the video is proof, not decoration.
- Submission needs a public repo, something running on Stellar testnet or
  mainnet, contract IDs or transaction hashes, and clear run instructions.
- Deadline 29 Dec 2026, 20:00 UTC. Ties go to the earlier submission.

## Video rules we hold ourselves to

- Start on the live site. No opening title page.
- Live link visible in frame: goodluckigweze.github.io/stellar-preflight
- Full frame, readable text, mobile safe captions burned in.
- Voiceover synced segment by segment to what is on screen.
- Professional voice, loudness verified on the finished file, target about
  minus 14 LUFS integrated, true peak under minus 1 dB.
- Under 90 seconds. Every claim shown, nothing only said.
- Wallet SDK is the main angle. Agent is second. Preview is proof.

## Segment map

1. Live site hero, 0 to 10s.
   Voice: "Stellar payments settle in five seconds and cannot be reversed.
   Preflight is a safety SDK a wallet developer adds inside the send screen."
2. Exchange, no memo case, 10 to 28s.
   Tap the case, red verdict, sign button blocked.
   Voice: "Here is an exchange deposit with no memo. Preflight blocks
   signing and names the exact fix. Add the memo, and it turns green."
3. Fake USDC case, 28 to 40s.
   Voice: "Same guard for fake USDC. Anyone can issue an asset called USDC.
   Only one issuer is Circle. Wrong issuer, red, stop."
4. Copy the wallet code, 40 to 58s.
   Show the integration tab, tap Copy, paste into a file, run it.
   Voice: "For a wallet developer it is one file and one function, called
   when the user taps Send. Here is the copied code running for real.
   Red verdict, block signing. Every user of that wallet is protected."
5. Agent acts and stops, 58 to 78s.
   Terminal: node scripts/demo-agent.mjs
   Agent named on screen: Stellar Preflight Demo Agent, a Node MCP client.
   Voice: "Agents get the same engine over MCP. This demo agent calls
   check payment before signing, gets red, and stops itself. With the memo
   added, green, safe to sign."
6. Proof and close, 78 to 90s.
   Proof strip with testnet hashes on the live page.
   Voice: "Seeded and verified on Stellar testnet. No keys, no custody,
   read only. One integration, every wallet user warned before signing."

## Assets

- Live site: https://goodluckigweze.github.io/stellar-preflight/
- Repo: https://github.com/Goodluckigweze/stellar-preflight
- Wallet SDK demo: node scripts/demo-wallet-sdk.mjs
- Agent demo: node scripts/demo-agent.mjs
- Proof run: npm run proof, writes proof.json
