// Expanded testnet proof run. Fresh throwaway accounts, Friendbot funded,
// secret keys in memory only, never written. Writes public proof to proof.json:
// every transaction hash plus the engine verdict for each seeded case, so a
// judge can recheck both on Horizon without trusting this repo.
import * as S from "@stellar/stellar-sdk";
import { writeFileSync, readFileSync } from "node:fs";
import { checkPayment } from "../src/engine.js";

const server = new S.Horizon.Server("https://horizon-testnet.stellar.org");
const PASS = S.Networks.TESTNET;
const roles = ["payer", "exchange", "receiver", "issuer", "noTrustline"];
const kp = Object.fromEntries(roles.map(r => [r, S.Keypair.random()]));
const unfunded = S.Keypair.random(); // never funded: account creation case
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function fund(pub) {
  for (let a = 1; a <= 5; a++) {
    const r = await fetch("https://friendbot.stellar.org?addr=" + pub);
    if (r.ok) return;
    if (a === 5) throw new Error("friendbot " + r.status);
    await sleep(3000 * a);
  }
}

async function submit(source, ops, memo) {
  let last;
  for (let a = 1; a <= 6; a++) {
    const acct = await server.loadAccount(source.publicKey());
    const b = new S.TransactionBuilder(acct, { fee: S.BASE_FEE, networkPassphrase: PASS });
    ops.forEach(o => b.addOperation(o));
    if (memo) b.addMemo(S.Memo.text(memo));
    const tx = b.setTimeout(120).build();
    tx.sign(source);
    const hash = tx.hash().toString("hex");
    try { return (await server.submitTransaction(tx)).hash; }
    catch (e) {
      last = e;
      await sleep(4000 * a);
      try {
        const landed = await server.transactions().transaction(hash).call();
        if (landed && landed.successful) return hash;
      } catch { /* not landed, rebuild fresh */ }
      console.log("retry", a, JSON.stringify(e.response?.data?.extras?.result_codes || e.message || e));
    }
  }
  throw last;
}

for (const r of roles) { await fund(kp[r].publicKey()); console.log("funded", r); }
await sleep(8000); // let Horizon index the Friendbot accounts before submitting

const usdx = new S.Asset("USDX", kp.issuer.publicKey());
const tx = {};

// 1. Exchange style account demands a memo (SEP-29).
tx.memoRequired = await submit(kp.exchange, [
  S.Operation.manageData({ name: "config.memo_required", value: "1" }),
]);
// 2. Issuer enables clawback, so the amber issuer warning has a live case.
tx.issuerClawbackFlag = await submit(kp.issuer, [
  S.Operation.setOptions({ setFlags: S.AuthRevocableFlag | S.AuthClawbackEnabledFlag }),
]);
// 3. Receiver and payer trust USDX, issuer funds both.
tx.receiverTrustline = await submit(kp.receiver, [S.Operation.changeTrust({ asset: usdx })]);
tx.payerTrustline = await submit(kp.payer, [S.Operation.changeTrust({ asset: usdx })]);
tx.issueUsdx = await submit(kp.issuer, [
  S.Operation.payment({ destination: kp.receiver.publicKey(), asset: usdx, amount: "500" }),
  S.Operation.payment({ destination: kp.payer.publicKey(), asset: usdx, amount: "500" }),
]);
// 4. The fixed payment: XLM to the exchange WITH memo. This is the green
//    after the red missing memo case, landed on chain.
tx.exchangePaymentWithMemo = await submit(kp.payer, [
  S.Operation.payment({ destination: kp.exchange.publicKey(), asset: S.Asset.native(), amount: "10" }),
], "deposit-1234");
// 5. Green issued asset payment.
tx.usdxPayment = await submit(kp.payer, [
  S.Operation.payment({ destination: kp.receiver.publicKey(), asset: usdx, amount: "25" }),
], "preflight-proof");
// 6. Account creation payment to a brand new account (the amber case, landed).
tx.accountCreation = await submit(kp.payer, [
  S.Operation.createAccount({ destination: unfunded.publicKey(), startingBalance: "2" }),
]);

// Engine verdicts against the live accounts just created.
const CIRCLE = "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5";
const cases = {
  exchangeNoMemo: { destination: kp.exchange.publicKey(), assetCode: "XLM", amount: "10", memo: "", network: "testnet", source: kp.payer.publicKey() },
  exchangeWithMemo: { destination: kp.exchange.publicKey(), assetCode: "XLM", amount: "10", memo: "deposit-1234", network: "testnet", source: kp.payer.publicKey() },
  fakeUsdc: { destination: kp.receiver.publicKey(), assetCode: "USDC", issuer: kp.issuer.publicKey(), amount: "10", network: "testnet", source: kp.payer.publicKey() },
  realUsdcNoTrustline: { destination: kp.noTrustline.publicKey(), assetCode: "USDC", issuer: CIRCLE, amount: "10", network: "testnet", source: kp.payer.publicKey() },
  correctUsdx: { destination: kp.receiver.publicKey(), assetCode: "USDX", issuer: kp.issuer.publicKey(), amount: "25", memo: "preflight-proof", network: "testnet", source: kp.payer.publicKey() },
  typoAddress: { destination: kp.receiver.publicKey().slice(0, -1) + "A", assetCode: "XLM", amount: "10", network: "testnet", source: kp.payer.publicKey() },
  newAccount: { destination: S.Keypair.random().publicKey(), assetCode: "XLM", amount: "2", network: "testnet", source: kp.payer.publicKey() },
};
const verdicts = {};
for (const [name, input] of Object.entries(cases)) {
  const r = await checkPayment(input);
  verdicts[name] = {
    verdict: r.verdict,
    failedOrWarned: r.checks.filter(c => c.status !== "pass").map(c => c.id + ":" + c.status),
  };
  console.log(name, r.verdict, verdicts[name].failedOrWarned.join(","));
}

// Verify every hash, old seed and new proof, successful on Horizon.
async function verify(hash) {
  const t = await server.transactions().transaction(hash).call();
  return { successful: t.successful, ledger: t.ledger_attr ?? t.ledger, createdAt: t.created_at };
}
const seed = JSON.parse(readFileSync(new URL("../seed.json", import.meta.url), "utf8"));
const verified = {};
for (const [k, h] of Object.entries({ ...seed.transactions, ...tx })) {
  verified[k] = { hash: h, ...(await verify(h)) };
  console.log("verified", k, verified[k].successful, verified[k].ledger);
}

const proof = {
  network: "testnet",
  runAt: new Date().toISOString(),
  note: "Fresh throwaway accounts funded by Friendbot. Secret keys stayed in memory and were never written. Re-run with npm run proof.",
  accounts: { ...Object.fromEntries(roles.map(r => [r, kp[r].publicKey()])), createdAccount: unfunded.publicKey() },
  transactions: tx,
  verdicts,
  verifiedOnHorizon: verified,
  explorer: "https://stellar.expert/explorer/testnet/tx/",
};
writeFileSync(new URL("../proof.json", import.meta.url), JSON.stringify(proof, null, 2));
console.log(JSON.stringify(proof, null, 2));
