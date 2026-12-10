#!/usr/bin/env node
/**
 * YieldPulse x402 CLI & Local stdio MCP Server.
 * Usage:
 *   npx -y github:gewenbo01-debug/yieldpulse-x402 --stdio
 *   npx -y github:gewenbo01-debug/yieldpulse-x402 --scan Base USDC 5000 30
 *   npx -y github:gewenbo01-debug/yieldpulse-x402 --compare USDC 10000 30
 */

import readline from "node:readline";
import { runYieldAnalysis } from "../src/analyzer.js";
import { runBatchHistoricalPrices } from "../src/batchPrices.js";
import { runBlockByTimestamp } from "../src/blockOracle.js";
import { CANONICAL_URL } from "../src/config.js";
import { handleMcpRequest } from "../src/mcp.js";

const args = process.argv.slice(2);

function getArg(flag) {
  const idx = args.indexOf(flag);
  return idx >= 0 && args[idx + 1] ? args[idx + 1] : null;
}

async function runStdio() {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  for await (const line of rl) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const req = JSON.parse(trimmed);
      const res = await handleMcpRequest({ body: req, headers: {}, baseUrl: CANONICAL_URL });
      if (req.id !== undefined && req.id !== null) {
        process.stdout.write(JSON.stringify(res.body) + "\n");
      }
    } catch (err) {
      process.stdout.write(
        JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: err?.message || "Parse error" } }) + "\n"
      );
    }
  }
}

async function main() {
  if (args.includes("--stdio")) return runStdio();

  if (args.includes("--scan")) {
    const idx = args.indexOf("--scan");
    const chain = args[idx + 1] && !args[idx + 1].startsWith("--") ? args[idx + 1] : "Base";
    const asset = args[idx + 2] && !args[idx + 2].startsWith("--") ? args[idx + 2] : "USDC";
    const capital = Number(args[idx + 3] && !args[idx + 3].startsWith("--") ? args[idx + 3] : 5000);
    const days = Number(args[idx + 4] && !args[idx + 4].startsWith("--") ? args[idx + 4] : 30);
    const r = await runYieldAnalysis({ chain, asset, capital, days, deep: false });
    console.log(JSON.stringify(r, null, 2));
    return;
  }

  if (args.includes("--compare")) {
    const idx = args.indexOf("--compare");
    const asset = args[idx + 1] && !args[idx + 1].startsWith("--") ? args[idx + 1] : "USDC";
    const capital = Number(args[idx + 2] && !args[idx + 2].startsWith("--") ? args[idx + 2] : 10000);
    const days = Number(args[idx + 3] && !args[idx + 3].startsWith("--") ? args[idx + 3] : 30);
    const r = await runYieldAnalysis({ chain: "All", asset, capital, days, deep: true });
    console.log(JSON.stringify(r, null, 2));
    return;
  }

  if (args.includes("--batch-prices")) {
    const idx = args.indexOf("--batch-prices");
    const coins = args[idx + 1] && !args[idx + 1].startsWith("--") ? args[idx + 1] : "BTC,ETH,BASE:USDC";
    const timestamps = args[idx + 2] && !args[idx + 2].startsWith("--") ? args[idx + 2] : undefined;
    const r = await runBatchHistoricalPrices({ coins, timestamps, sample: true });
    console.log(JSON.stringify(r, null, 2));
    return;
  }

  if (args.includes("--block")) {
    const idx = args.indexOf("--block");
    const chain = args[idx + 1] && !args[idx + 1].startsWith("--") ? args[idx + 1] : "base";
    const timestamp = args[idx + 2] && !args[idx + 2].startsWith("--") ? args[idx + 2] : undefined;
    const r = await runBlockByTimestamp({ chain, timestamp, sample: true });
    console.log(JSON.stringify(r, null, 2));
    return;
  }

  const chain = getArg("--chain") || "Base";
  if (args.includes("--help") || args.length === 0) {
    console.log(
      `YieldPulse x402 CLI\n  --stdio                             Run local stdio MCP server\n  --scan [chain] [asset] [usd] [days] Scan live gas-adjusted DeFi yields (default: Base USDC 5000 30)\n  --batch-prices [coins] [timestamps] Sample batch historical token prices (default: BTC,ETH,BASE:USDC)\n  --block [chain] [timestamp]         Closest block number for a Unix timestamp or ISO date\n  --compare [asset] [usd] [days]      Run 6-chain Net-APY comparison matrix`
    );
    return;
  }

  const r = await runYieldAnalysis({ chain, asset: getArg("--asset") || "USDC", capital: Number(getArg("--capital") || 5000), days: Number(getArg("--days") || 30), deep: false });
  console.log(JSON.stringify(r, null, 2));
}

main().catch((err) => {
  console.error(err?.message || err);
  process.exit(1);
});
