import { checkPayment } from "./src/engine.js";

const $ = id => document.getElementById(id);
let wallet = null; // ephemeral testnet keypair, memory only
let lastVerdict = null;
let seed = null;
fetch("seed.json").then(r => r.json()).then(s => seed = s).catch(() => {});

const CIRCLE_TESTNET = "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5";

document.querySelectorAll("[data-preset]").forEach(btn => btn.onclick = () => {
  if (!seed) return;
  const a = seed.accounts, iss = seed.assets.usdxIssuer;
  const set = (dest, asset, issuer, amount, memo) => {
    $("dest").value = dest; $("asset").value = asset; $("issuer").value = issuer;
    $("amount").value = amount; $("memo").value = memo; $("network").value = "testnet";
  };
  ({
    memo: () => set(a.exchange, "XLM", "", 10, ""),
    fake: () => set(a.friendNoTrustline, "USDC", iss, 10, ""),
    trustline: () => set(a.friendNoTrustline, "USDC", CIRCLE_TESTNET, 10, ""),
    green: () => set(a.goodReceiver, "XLM", "", 10, ""),
    typo: () => set(a.goodReceiver.slice(0, -1) + "A", "XLM", "", 10, ""),
  })[btn.dataset.preset]();
  runCheck();
});

$("makeWallet").onclick = async () => {
  wallet = StellarSdk.Keypair.random();
  $("walletInfo").textContent = "Funding " + wallet.publicKey() + " ...";
  const r = await fetch("https://friendbot.stellar.org?addr=" + wallet.publicKey());
  $("walletInfo").textContent = r.ok
    ? "Testnet wallet ready: " + wallet.publicKey()
    : "Friendbot failed, try again.";
  updateSend();
};

async function runCheck() {
  $("result").className = "result idle";
  $("result").textContent = "Checking public Horizon data...";
  const r = await checkPayment({
    destination: $("dest").value, assetCode: $("asset").value, issuer: $("issuer").value,
    amount: $("amount").value, memo: $("memo").value, network: $("network").value,
    source: wallet ? wallet.publicKey() : undefined,
  });
  lastVerdict = r.verdict;
  $("result").className = "result " + r.verdict;
  $("result").textContent = r.summary;
  $("checks").innerHTML = r.checks.map(c =>
    `<li><span class="tag ${c.status}">${c.status.toUpperCase()}</span><b>${c.title}</b>
     <p>${c.detail}</p>${c.fix ? `<p class="fix">Fix: ${c.fix}</p>` : ""}</li>`).join("");
  updateSend();
}
$("check").onclick = runCheck;
["dest", "asset", "issuer", "amount", "memo", "network"].forEach(id =>
  $(id).addEventListener("input", () => { lastVerdict = null; updateSend(); }));

function updateSend() {
  const ok = wallet && (lastVerdict === "green" || lastVerdict === "amber") && $("network").value === "testnet";
  $("send").disabled = !ok;
  $("send").textContent = lastVerdict === "red" ? "Blocked by preflight"
    : lastVerdict === "amber" ? "I read the warning, sign and send" : "Sign and send on testnet";
}

// Integration tabs: wallet, agent, verdict. One panel visible at a time.
const tabBtns = [...document.querySelectorAll("[data-tab]")];
function selectTab(name) {
  tabBtns.forEach(b => b.setAttribute("aria-selected", String(b.dataset.tab === name)));
  document.querySelectorAll("[data-panel]").forEach(p => { p.hidden = p.dataset.panel !== name; });
}
tabBtns.forEach(b => b.onclick = () => selectTab(b.dataset.tab));

// Copy buttons for the integration snippets.
document.querySelectorAll("[data-copy]").forEach(btn => btn.onclick = async () => {
  const text = document.getElementById(btn.dataset.copy).textContent;
  try {
    await navigator.clipboard.writeText(text);
    btn.textContent = "Copied";
  } catch {
    btn.textContent = "Select and copy";
  }
  setTimeout(() => { btn.textContent = "Copy"; }, 2000);
});

$("send").onclick = async () => {
  const server = new StellarSdk.Horizon.Server("https://horizon-testnet.stellar.org");
  $("txout").textContent = "Submitting...";
  try {
    const acct = await server.loadAccount(wallet.publicKey());
    const code = $("asset").value;
    const asset = code === "XLM" ? StellarSdk.Asset.native()
      : new StellarSdk.Asset(code, $("issuer").value.trim());
    const b = new StellarSdk.TransactionBuilder(acct, {
      fee: StellarSdk.BASE_FEE, networkPassphrase: StellarSdk.Networks.TESTNET,
    }).addOperation(StellarSdk.Operation.payment({
      destination: $("dest").value.trim(), asset, amount: String($("amount").value),
    }));
    if ($("memo").value.trim()) b.addMemo(StellarSdk.Memo.text($("memo").value.trim()));
    const tx = b.setTimeout(60).build();
    tx.sign(wallet);
    const res = await server.submitTransaction(tx);
    $("txout").innerHTML = `Sent. Tx <a href="https://stellar.expert/explorer/testnet/tx/${res.hash}">${res.hash}</a>`;
  } catch (e) {
    $("txout").textContent = "Submit failed: " + (e.response?.data?.extras?.result_codes?.operations?.join(", ") || e.message);
  }
};
