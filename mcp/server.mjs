#!/usr/bin/env node
// Minimal MCP server over stdio. One tool: check_payment.
// Agents call it before signing. Red verdict means stop.
import { createInterface } from "node:readline";
import { checkPayment } from "../src/engine.js";

const tool = {
  name: "check_payment",
  description: "Preflight a Stellar payment before signing. Checks address checksum, fake asset issuer, memo required, trustline, reserve and sender balance using public Horizon data. Returns verdict green, amber or red with evidence. Never sign on red.",
  annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
  inputSchema: {
    type: "object",
    properties: {
      destination: { type: "string", maxLength: 128, description: "Destination G... or M... address" },
      assetCode: { type: "string", maxLength: 12, description: "XLM, USDC, or other asset code" },
      issuer: { type: "string", maxLength: 128, description: "Issuer address for issued assets" },
      amount: { type: "string", maxLength: 64 },
      memo: { type: "string", maxLength: 256 },
      network: { type: "string", enum: ["testnet", "mainnet"] },
      source: { type: "string", maxLength: 128, description: "Sender address, optional" },
    },
    required: ["destination", "amount"],
    additionalProperties: false,
  },
};

const rl = createInterface({ input: process.stdin });
rl.on("line", async line => {
  let msg; try { msg = JSON.parse(line); } catch { return; }
  const reply = result => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: msg.id, result }) + "\n");
  if (msg.method === "initialize")
    reply({ protocolVersion: "2024-11-05", capabilities: { tools: {} },
      serverInfo: { name: "stellar-preflight", version: "1.0.0" } });
  else if (msg.method === "tools/list") reply({ tools: [tool] });
  else if (msg.method === "tools/call" && msg.params?.name === "check_payment") {
    const r = await checkPayment(msg.params.arguments || {});
    reply({ content: [{ type: "text", text: JSON.stringify(r, null, 2) }] });
  } else if (msg.id !== undefined)
    process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: msg.id,
      error: { code: -32601, message: "method not found" } }) + "\n");
});
