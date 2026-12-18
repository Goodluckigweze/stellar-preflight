// What a wallet developer pastes in. Copy src/engine.js, call checkPayment
// when the user taps Send, act on the colour. Run: node scripts/demo-wallet-sdk.mjs
import { checkPayment } from "../src/engine.js";
import { readFileSync } from "node:fs";

const seed = JSON.parse(readFileSync(new URL("../seed.json", import.meta.url), "utf8"));

const r = await checkPayment({
  destination: seed.accounts.exchange,
  assetCode: "XLM",
  amount: "10",
  memo: "",
  network: "testnet",
});
console.log("Wallet send screen verdict:", r.verdict.toUpperCase());
console.log(r.summary);
if (r.verdict === "red") console.log("Wallet action: block signing, show the fix.");
