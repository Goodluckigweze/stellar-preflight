// Stellar Preflight Demo Agent: a small Node MCP client that acts like a
// payment agent on Stellar. It calls check_payment before signing and stops
// itself on red. This is the agent shown in the demo video. It never signs.
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";

const seed = JSON.parse(readFileSync(new URL("../seed.json", import.meta.url), "utf8"));
const exchange = seed.accounts.exchange;

const server = spawn("node", [new URL("../mcp/server.mjs", import.meta.url).pathname],
  { stdio: ["pipe", "pipe", "inherit"] });

let buf = "";
const pending = new Map();
server.stdout.on("data", d => {
  buf += d;
  let i;
  while ((i = buf.indexOf("\n")) >= 0) {
    const line = buf.slice(0, i); buf = buf.slice(i + 1);
    if (!line.trim()) continue;
    const msg = JSON.parse(line);
    if (pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  }
});
let nextId = 1;
const call = (method, params) => new Promise(res => {
  const id = nextId++;
  pending.set(id, res);
  server.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
});

console.log("AGENT: Stellar Preflight Demo Agent (Node MCP client)");
await call("initialize", {});
const tools = await call("tools/list", {});
console.log("AGENT: tools available:", tools.result.tools.map(t => t.name).join(", "));

async function attempt(label, args) {
  console.log("\nAGENT: about to pay", args.amount, args.assetCode, "to exchange", exchange.slice(0, 8) + "...", label);
  console.log("AGENT: calling check_payment before signing...");
  const r = await call("tools/call", { name: "check_payment", arguments: args });
  const verdict = JSON.parse(r.result.content[0].text);
  console.log("PREFLIGHT:", verdict.verdict.toUpperCase(), "-", verdict.summary);
  for (const c of verdict.checks.filter(c => c.status !== "pass"))
    console.log("  ", c.status.toUpperCase(), c.title, c.fix ? "| Fix: " + c.fix : "");
  console.log(verdict.verdict === "red"
    ? "AGENT DECISION: STOP. I will not sign this payment."
    : "AGENT DECISION: GO. Safe to sign.");
  return verdict.verdict;
}

await attempt("(no memo)", { destination: exchange, assetCode: "XLM", amount: "10", network: "testnet" });
await attempt("(memo added)", { destination: exchange, assetCode: "XLM", amount: "10", memo: "deposit-1234", network: "testnet" });
server.stdin.end();
process.exit(0);
