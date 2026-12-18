// Stellar Preflight engine. Read only. No keys, no custody, no signing.
// Works in browser and Node 18+. All checks use public Horizon data.

export const NETWORKS = {
  testnet: "https://horizon-testnet.stellar.org",
  mainnet: "https://horizon.stellar.org",
};

// Well known issuers. Same code from any other issuer is an impersonator.
export const KNOWN_ISSUERS = {
  USDC: {
    mainnet: "GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN", // Circle
    testnet: "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5", // Circle testnet
  },
  EURC: {
    mainnet: "GDHU6WRG4IEQXM5NZ4BMPKOXHW76MZM4Y2IEMFDVXBSDP6SJY4ITNPP2", // Circle
  },
};

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
function base32Decode(s) {
  let bits = 0, val = 0; const out = [];
  for (const c of s.replace(/=+$/, "")) {
    const i = B32.indexOf(c); if (i < 0) return null;
    val = (val << 5) | i; bits += 5;
    if (bits >= 8) { out.push((val >> (bits - 8)) & 255); bits -= 8; }
  }
  return Uint8Array.from(out);
}
function crc16(bytes) {
  let crc = 0;
  for (const b of bytes) {
    crc ^= b << 8;
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc;
}
// Validate a Stellar StrKey (G... account or M... muxed) incl. checksum.
export function validateAddress(addr) {
  if (typeof addr !== "string") return { ok: false, reason: "Address is empty." };
  const a = addr.trim();
  if (!/^[GM][A-Z2-7]+$/.test(a)) return { ok: false, reason: "Not a Stellar address. It should start with G and use only A-Z and 2-7." };
  const raw = base32Decode(a);
  if (!raw || raw.length < 35) return { ok: false, reason: "Address is too short. A character may be missing from the copy." };
  const body = raw.slice(0, -2), sum = raw[raw.length - 2] | (raw[raw.length - 1] << 8);
  if (crc16(body) !== sum) return { ok: false, reason: "Checksum failed. One character is wrong. Do not send, copy the address again." };
  return { ok: true, muxed: a[0] === "M" };
}

async function getJson(fetchFn, url) {
  const r = await fetchFn(url);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error("Horizon returned " + r.status);
  return r.json();
}

/**
 * checkPayment({ destination, assetCode, issuer, amount, memo, network, source })
 * assetCode "XLM" or omitted means native. Returns verdict green|amber|red
 * with a list of checks: { id, status: pass|warn|fail, title, detail, fix }
 */
export async function checkPayment(input, fetchFn = fetch) {
  const network = input.network === "mainnet" ? "mainnet" : "testnet";
  const horizon = NETWORKS[network];
  const code = (input.assetCode || "XLM").trim().toUpperCase();
  const issuer = (input.issuer || "").trim();
  const amount = Number(input.amount);
  const memo = (input.memo || "").trim();
  const checks = [];
  const add = (id, status, title, detail, fix) => checks.push({ id, status, title, detail, fix: fix || "" });

  // 1. Address shape and checksum. Catches the classic bad copy paste.
  const v = validateAddress(input.destination || "");
  if (!v.ok) {
    add("address", "fail", "Destination address is invalid", v.reason, "Copy the full address again from the receiver.");
    return finish(checks, network);
  }
  add("address", "pass", "Address checksum valid", v.muxed ? "Muxed address. The memo is encoded inside it." : "Full address, checksum matches.");

  // 2. Amount sanity.
  if (!Number.isFinite(amount) || amount <= 0) add("amount", "fail", "Amount is not valid", "Enter an amount above zero.", "Fix the amount.");
  else if (Math.round(amount * 1e7) !== amount * 1e7 && String(input.amount).split(".")[1]?.length > 7)
    add("amount", "fail", "Too many decimal places", "Stellar allows at most 7 decimal places.", "Round the amount to 7 decimals.");
  else add("amount", "pass", "Amount valid", amount + " " + code);

  // 3. Fake ticker. Same code, wrong issuer.
  const known = KNOWN_ISSUERS[code]?.[network];
  if (code !== "XLM" && known && issuer && issuer !== known) {
    add("issuer", "fail", "Fake " + code + " issuer",
      "Real " + code + " on " + network + " is issued by " + known.slice(0, 6) + "..." + known.slice(-4) +
      ". This asset comes from " + issuer.slice(0, 6) + "..." + issuer.slice(-4) + ". Anyone can issue an asset with the same name.",
      "Do not send or buy this asset. Use the real issuer.");
  } else if (code !== "XLM" && known && issuer === known) {
    add("issuer", "pass", "Issuer verified", code + " issuer matches the known issuer for " + network + ".");
  } else if (code !== "XLM" && !issuer) {
    add("issuer", "fail", "Issuer missing", code + " is not native XLM. Without the issuer, the asset is not identified.", "Add the issuer address.");
  }

  // 4. Destination account state.
  let dest = null;
  try { dest = await getJson(fetchFn, horizon + "/accounts/" + input.destination.trim()); }
  catch (e) { add("network", "warn", "Could not reach Horizon", String(e.message || e), "Retry before sending."); return finish(checks, network); }

  if (!dest) {
    if (code === "XLM" && amount >= 1)
      add("account", "warn", "Account does not exist yet", "This payment would create the account. Check the address character by character, a typo creates a stranger's account.", "Confirm the address with the receiver out of band.");
    else
      add("account", "fail", "Account does not exist", "Destination is not funded on " + network + ". " + (code === "XLM" ? "Creating it needs at least 1 XLM." : "It cannot hold " + code + " until funded and a trustline is added."),
        "Ask the receiver to fund the account first, or check you picked the right network.");
    return finish(checks, network);
  }
  add("account", "pass", "Account exists on " + network, "Sequence and balances read from Horizon.");

  // 5. Memo required (SEP-29 config.memo_required data entry).
  const memoReq = dest.data && dest.data["config.memo_required"];
  const memoRequired = memoReq && atob(memoReq) === "1";
  if (memoRequired && !memo && !v.muxed)
    add("memo", "fail", "Memo required, memo is empty",
      "This destination, usually an exchange, needs a memo to credit the right user. Sending without it can strand the funds in the exchange account.",
      "Copy the memo from the deposit page and paste it here.");
  else if (memoRequired)
    add("memo", "pass", "Memo present", "Destination requires a memo and one is set.");
  else if (memo)
    add("memo", "pass", "Memo set", "Destination does not require one. Harmless to include.");

  // 6. Trustline for issued assets.
  if (code !== "XLM" && issuer) {
    const bal = (dest.balances || []).find(b => b.asset_code === code && b.asset_issuer === issuer);
    if (!bal)
      add("trustline", "fail", "Receiver has no " + code + " trustline",
        "On Stellar an account must opt in before it can hold an issued asset. This payment would fail, or worse, be sent as a claimable balance the receiver never claims.",
        "Ask the receiver to add a " + code + " trustline, then check again.");
    else if (bal.is_authorized === false)
      add("trustline", "fail", "Trustline is not authorized", "The issuer has not authorized this account to hold " + code + ".", "Receiver must complete issuer authorization first.");
    else if (Number(bal.limit) - Number(bal.balance) < amount)
      add("trustline", "fail", "Trustline limit too low", "Receiver can hold " + bal.limit + " " + code + " and already holds " + bal.balance + ".", "Receiver should raise the trustline limit.");
    else add("trustline", "pass", "Trustline found", "Receiver holds " + bal.balance + " " + code + ", limit " + bal.limit + ".");
  }

  // 7. Reserve headroom on destination.
  const native = (dest.balances || []).find(b => b.asset_type === "native");
  if (native && Number(native.balance) < 1.5 && code !== "XLM")
    add("reserve", "warn", "Receiver is low on XLM reserve", "Balance " + native.balance + " XLM. New trustlines and offers may fail until topped up.", "Consider sending a little XLM too.");

  // 8. Issuer flags.
  if (code !== "XLM" && issuer && validateAddress(issuer).ok) {
    try {
      const iss = await getJson(fetchFn, horizon + "/accounts/" + issuer);
      if (!iss) add("issuer-account", "fail", "Issuer account not found", "The issuer does not exist on " + network + ". Wrong network or wrong issuer.", "Check network and issuer.");
      else {
        if (iss.flags?.auth_required) add("issuer-flags", "warn", "Issuer requires authorization", "New holders need issuer approval before receiving " + code + ".", "Confirm receiver is authorized.");
        if (iss.flags?.auth_clawback_enabled) add("issuer-flags", "warn", "Issuer can claw back", "This asset has clawback enabled. The issuer can take it back.", "Know the issuer before holding size.");
        if (iss.home_domain) add("issuer-domain", "pass", "Issuer home domain", iss.home_domain + ". Verify the asset is listed in its stellar.toml.");
      }
    } catch { /* issuer read is best effort */ }
  }

  // 9. Source balance, when the sender is known.
  if (input.source && validateAddress(input.source).ok) {
    try {
      const src = await getJson(fetchFn, horizon + "/accounts/" + input.source.trim());
      const bal = src && (src.balances || []).find(b => code === "XLM" ? b.asset_type === "native" : b.asset_code === code && b.asset_issuer === issuer);
      if (!bal) add("source", "fail", "Sender holds no " + code, "Source account has no balance for this asset.", "Fund the sender or change asset.");
      else if (Number(bal.balance) < amount) add("source", "fail", "Sender balance too low", "Holds " + bal.balance + " " + code + ", sending " + amount + ".", "Lower the amount or top up.");
      else add("source", "pass", "Sender can cover it", "Holds " + bal.balance + " " + code + ".");
    } catch { /* best effort */ }
  }

  return finish(checks, network);
}

function finish(checks, network) {
  const verdict = checks.some(c => c.status === "fail") ? "red" : checks.some(c => c.status === "warn") ? "amber" : "green";
  return {
    verdict, network, checks,
    summary: verdict === "red" ? "STOP. Do not sign. Fix the failed checks first."
      : verdict === "amber" ? "WARNING. Read the warnings before signing."
      : "SAFE TO SIGN. All checks passed.",
    checkedAt: new Date().toISOString(),
  };
}
