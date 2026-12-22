import { test } from "node:test";
import assert from "node:assert";
import { checkPayment, validateAddress } from "../src/engine.js";

const GOOD = "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5"; // valid checksum
const CIRCLE_TESTNET = GOOD;
const FAKE_ISSUER = "GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN";

function horizon(accounts) {
  return async (url) => {
    const id = url.split("/accounts/")[1];
    const body = accounts[id];
    return body
      ? { ok: true, status: 200, json: async () => body }
      : { ok: false, status: 404, json: async () => ({}) };
  };
}
const acct = (extra = {}) => ({
  balances: [{ asset_type: "native", balance: "100.0000000" }],
  data: {}, flags: {}, ...extra,
});

test("checksum catches a bad copy paste", () => {
  assert.equal(validateAddress(GOOD).ok, true);
  assert.equal(validateAddress(GOOD.slice(0, -1) + "A").ok, false);
  assert.equal(validateAddress("not an address").ok, false);
});

test("green: correct XLM payment", async () => {
  const r = await checkPayment({ destination: GOOD, assetCode: "XLM", amount: 5 }, horizon({ [GOOD]: acct() }));
  assert.equal(r.verdict, "green");
});

test("red: exchange memo required and missing", async () => {
  const dest = acct({ data: { "config.memo_required": btoa("1") } });
  const r = await checkPayment({ destination: GOOD, assetCode: "XLM", amount: 5 }, horizon({ [GOOD]: dest }));
  assert.equal(r.verdict, "red");
  assert.ok(r.checks.find(c => c.id === "memo" && c.status === "fail"));
  const ok = await checkPayment({ destination: GOOD, assetCode: "XLM", amount: 5, memo: "12345" }, horizon({ [GOOD]: dest }));
  assert.equal(ok.verdict, "green");
});

test("red: fake USDC issuer", async () => {
  const r = await checkPayment(
    { destination: GOOD, assetCode: "USDC", issuer: FAKE_ISSUER, amount: 10, network: "testnet" },
    horizon({ [GOOD]: acct(), [FAKE_ISSUER]: acct() }));
  assert.equal(r.verdict, "red");
  assert.ok(r.checks.find(c => c.id === "issuer" && c.status === "fail"));
});

test("red: no trustline, green once trustline exists", async () => {
  const noTl = await checkPayment(
    { destination: GOOD, assetCode: "USDC", issuer: CIRCLE_TESTNET, amount: 10 },
    horizon({ [GOOD]: acct(), [CIRCLE_TESTNET]: acct() }));
  assert.equal(noTl.verdict, "red");
  const withTl = acct({ balances: [
    { asset_type: "native", balance: "100" },
    { asset_code: "USDC", asset_issuer: CIRCLE_TESTNET, balance: "50", limit: "1000", is_authorized: true },
  ]});
  const yes = await checkPayment(
    { destination: FAKE_ISSUER, assetCode: "USDC", issuer: CIRCLE_TESTNET, amount: 10 },
    horizon({ [FAKE_ISSUER]: withTl, [CIRCLE_TESTNET]: acct() }));
  assert.equal(yes.verdict, "green");
});

test("red: unfunded destination for issued asset, amber for 1+ XLM create", async () => {
  const r = await checkPayment({ destination: GOOD, assetCode: "USDC", issuer: CIRCLE_TESTNET, amount: 10 }, horizon({}));
  assert.equal(r.verdict, "red");
  const a = await checkPayment({ destination: GOOD, assetCode: "XLM", amount: 5 }, horizon({}));
  assert.equal(a.verdict, "amber");
});

// MCP tool check_payment wraps checkPayment.
