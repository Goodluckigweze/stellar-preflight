// Seeds real Stellar testnet cases for the demo and writes public proof
// to seed.json. Secret keys stay in memory and are never written to disk.
import * as S from "@stellar/stellar-sdk";
import { writeFileSync } from "node:fs";

const server = new S.Horizon.Server("https://horizon-testnet.stellar.org");
const PASS = S.Networks.TESTNET;
const roles = ["issuer", "exchange", "friendNoTrustline", "goodReceiver", "sender"];
const kp = Object.fromEntries(roles.map(r => [r, S.Keypair.random()]));

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function fund(pub) {
  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      const r = await fetch("https://friendbot.stellar.org?addr=" + pub);
      if (r.ok) return;
      if (attempt === 5) throw new Error("friendbot " + r.status + " for " + pub);
    } catch (e) {
      if (attempt === 5) throw e;
    }
    await sleep(3000 * attempt);
  }
}

async function submit(source, ops, memo) {
  let lastError;
  for (let attempt = 1; attempt <= 6; attempt++) {
    const acct = await server.loadAccount(source.publicKey());
    const b = new S.TransactionBuilder(acct, { fee: S.BASE_FEE, networkPassphrase: PASS });
    ops.forEach(o => b.addOperation(o));
    if (memo) b.addMemo(S.Memo.text(memo));
    const tx = b.setTimeout(120).build();
    tx.sign(source);
    const hash = tx.hash().toString("hex");
    try {
      const res = await server.submitTransaction(tx);
      return res.hash;
    } catch (e) {
      lastError = e;
      // A lost response does not mean a lost transaction. Check the hash
      // on Horizon before rebuilding, so a retry never double pays.
      await sleep(4000 * attempt);
      try {
        const landed = await server.transactions().transaction(hash).call();
        if (landed && landed.successful) return hash;
      } catch { /* not landed yet, rebuild with a fresh sequence */ }
      console.log("submit retry", attempt, String(e.message || e).slice(0, 120));
    }
  }
  throw lastError;
}

for (const r of roles) { await fund(kp[r].publicKey()); console.log("funded", r, kp[r].publicKey()); }

const usdx = new S.Asset("USDX", kp.issuer.publicKey());
const fakeUsdc = new S.Asset("USDC", kp.issuer.publicKey());
const tx = {};

// Exchange-style account: SEP-29 memo required.
tx.memoRequired = await submit(kp.exchange, [
  S.Operation.manageData({ name: "config.memo_required", value: "1" }),
]);
console.log("memo_required set", tx.memoRequired);

// Trustlines first, then issue USDX to receiver and sender.
tx.trustline = await submit(kp.goodReceiver, [S.Operation.changeTrust({ asset: usdx })]);
tx.senderTrustline = await submit(kp.sender, [S.Operation.changeTrust({ asset: usdx })]);
tx.issueUsdx = await submit(kp.issuer, [
  S.Operation.payment({ destination: kp.goodReceiver.publicKey(), asset: usdx, amount: "500" }),
  S.Operation.payment({ destination: kp.sender.publicKey(), asset: usdx, amount: "500" }),
]);
console.log("usdx issued", tx.issueUsdx);

// The green proof payment: sender pays good receiver 25 USDX with memo.
tx.greenPayment = await submit(kp.sender, [
  S.Operation.payment({ destination: kp.goodReceiver.publicKey(), asset: usdx, amount: "25" }),
], "preflight-green");
console.log("green payment", tx.greenPayment);

const seed = {
  network: "testnet",
  seededAt: new Date().toISOString(),
  accounts: Object.fromEntries(roles.map(r => [r, kp[r].publicKey()])),
  assets: {
    usdxIssuer: kp.issuer.publicKey(),
    fakeUsdcIssuer: kp.issuer.publicKey(),
    circleTestnetUsdcIssuer: "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5",
  },
  transactions: tx,
  explorer: "https://stellar.expert/explorer/testnet/tx/",
};
writeFileSync(new URL("../seed.json", import.meta.url), JSON.stringify(seed, null, 2));
console.log(JSON.stringify(seed, null, 2));
