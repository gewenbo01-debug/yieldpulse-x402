import assert from "node:assert/strict";
import http from "node:http";
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runYieldAnalysis, scorePool } from "../src/analyzer.js";
import { analyzePriceSeries, parseBatchPriceInput, runBatchHistoricalPrices } from "../src/batchPrices.js";
import { normalizeBlockChain, parseBlockByTimestampInput, runBlockByTimestamp } from "../src/blockOracle.js";
import { FALLBACK_POOLS, PAY_TO_ADDRESS } from "../src/config.js";
import { routeRequest } from "../src/router.js";
import { buildZipBuffer, verifyKitToken } from "../src/txVerifier.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

async function testAnalyzerAndTraps() {
  const res = await runYieldAnalysis(
    { chain: "Base", asset: "USDC", capital: 5000, days: 30, minTvl: 100000, deep: true },
    { pools: FALLBACK_POOLS }
  );
  assert.equal(res.mode, "yield_oracle");
  assert.ok(res.topPools.length >= 3);
  assert.ok(res.topPools[0].grade === "A" || res.topPools[0].grade === "B");
  assert.ok(res.topPools.every((p) => p.project !== "degen-farm-example"), "multi-asset IL trap must be filtered from safe USDC scan");
  assert.ok(res.summary.trapPoolsFlagged >= 1, "should flag high-emission degen trap pool");
  assert.ok(Array.isArray(res.crossChainMatrix) && res.crossChainMatrix.length >= 5);
  assert.equal(res.allocationPlan.length, 3);

  // Verify Ethereum L1 gas drag kills $500 30d yield
  const ethSmall = scorePool(
    {
      pool: "eth-test",
      chain: "Ethereum",
      project: "aave-v3",
      symbol: "USDC",
      tvlUsd: 1e9,
      apy: 5.5,
      apyBase: 5.5,
      apyReward: 0,
      apyPct7D: 0,
      stablecoin: true,
      ilRisk: "no",
      exposure: "single",
      sigma: 0.01,
    },
    { capitalUsd: 500, days: 30 }
  );
  assert.ok(ethSmall.netReturnUsd < 0, "Ethereum $14.50 gas must make $500 30d yield negative");
  assert.ok(ethSmall.flags.includes("GAS_EATS_YIELD"));
  console.log("PASS testAnalyzerAndTraps");
}

async function testBatchHistoricalPrices() {
  const parsed = parseBatchPriceInput({
    coins: "BTC,ETH,BASE:USDC",
    timestamps: "1764547200,1764806400,1765152000",
    searchWidth: "6h",
  });
  assert.deepEqual(Object.keys(parsed.coinsMap), [
    "coingecko:bitcoin",
    "coingecko:ethereum",
    "base:0x833589fcd6edb6e08f4c7c32d4f71b54bda02913",
  ]);
  assert.throws(() => parseBatchPriceInput({ coins: "invalid coin!" }), /Invalid coin ID/);

  const stats = analyzePriceSeries([
    { timestamp: 1764547200, price: 100, confidence: 0.99 },
    { timestamp: 1764806400, price: 80, confidence: 0.99 },
    { timestamp: 1765152000, price: 120, confidence: 0.99 },
  ]);
  assert.equal(stats.returnPct, 20);
  assert.equal(stats.maxDrawdownPct, 20);
  assert.ok(stats.periodVolatilityPct > 0);

  const report = await runBatchHistoricalPrices(
    { coins: "BTC,ETH", timestamps: "1764547200,1765152000" },
    {
      batchResponse: {
        coins: {
          "coingecko:bitcoin": {
            symbol: "BTC",
            prices: [
              { timestamp: 1764547200, price: 90000, confidence: 0.99 },
              { timestamp: 1765152000, price: 99000, confidence: 0.99 },
            ],
          },
          "coingecko:ethereum": {
            symbol: "ETH",
            prices: [
              { timestamp: 1764547200, price: 3000, confidence: 0.99 },
              { timestamp: 1765152000, price: 3150, confidence: 0.99 },
            ],
          },
        },
      },
    }
  );
  assert.equal(report.mode, "batch_historical_prices");
  assert.equal(report.coinCount, 2);
  assert.equal(report.basketSummary.equalWeightReturnPct, 7.5);
  assert.equal(report.basketSummary.bestPerformer.symbol, "BTC");
  console.log("PASS testBatchHistoricalPrices");
}

async function testBlockByTimestamp() {
  assert.equal(normalizeBlockChain("eth"), "ethereum");
  assert.equal(normalizeBlockChain("8453"), "base");
  assert.throws(() => normalizeBlockChain("unknown-chain"), /Unsupported chain/);

  const parsed = parseBlockByTimestampInput({
    chain: "base",
    timestamps: "1733800000,2026-12-10T00:00:00Z",
  });
  assert.equal(parsed.chain, "base");
  assert.equal(parsed.timestamps.length, 2);

  const report = await runBlockByTimestamp(
    { chain: "base", timestamps: "1733800000" },
    {
      blockResponses: {
        "base:1733800000": { height: 23505325, timestamp: 1733799997 },
      },
    }
  );
  assert.equal(report.mode, "block_by_timestamp");
  assert.equal(report.blockHeight, 23505325);
  assert.equal(report.driftSeconds, -3);
  assert.equal(report.explorerUrl, "https://basescan.org/block/23505325");
  console.log("PASS testBlockByTimestamp");
}

async function testHttpRouterAndX402AndZip() {
  const mockFetch = async (url, opts) => {
    if (String(url).includes("coins.llama.fi/block/")) {
      return {
        ok: true,
        status: 200,
        json: async () => ({ height: 23505325, timestamp: 1733799997 }),
      };
    }
    if (String(url).includes("coins.llama.fi/batchHistorical")) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          coins: {
            "coingecko:bitcoin": {
              symbol: "BTC",
              prices: [
                { timestamp: 1764547200, price: 90000, confidence: 0.99 },
                { timestamp: 1765152000, price: 94500, confidence: 0.99 },
              ],
            },
            "coingecko:ethereum": {
              symbol: "ETH",
              prices: [
                { timestamp: 1764547200, price: 3000, confidence: 0.99 },
                { timestamp: 1765152000, price: 3090, confidence: 0.99 },
              ],
            },
            "base:0x833589fcd6edb6e08f4c7c32d4f71b54bda02913": {
              symbol: "USDC",
              prices: [
                { timestamp: 1764547200, price: 1.0, confidence: 0.99 },
                { timestamp: 1765152000, price: 1.0, confidence: 0.99 },
              ],
            },
          },
        }),
      };
    }
    if (String(url).includes("llama.fi")) {
      return { ok: true, status: 200, json: async () => ({ data: FALLBACK_POOLS }) };
    }
    if (String(url).includes("/verify")) {
      return { ok: true, status: 200, json: async () => ({ isValid: true, payer: "0x1111111111111111111111111111111111111111" }) };
    }
    if (String(url).includes("/settle")) {
      return { ok: true, status: 200, json: async () => ({ success: true, transaction: "0x" + "ab".repeat(32), network: "eip155:8453" }) };
    }
    if (opts?.body?.includes("eth_getTransactionReceipt")) {
      const paddedTo = "0x" + "0".repeat(24) + PAY_TO_ADDRESS.slice(2).toLowerCase();
      const paddedFrom = "0x" + "0".repeat(24) + "22".repeat(20);
      return {
        ok: true,
        status: 200,
        json: async () => ({
          result: {
            status: "0x1",
            logs: [
              {
                address: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831",
                topics: ["0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef", paddedFrom, paddedTo],
                data: "0x" + (29_000_000n).toString(16),
              },
            ],
          },
        }),
      };
    }
    throw new Error(`Unexpected fetch ${url}`);
  };

  const server = http.createServer((req, res) => routeRequest(req, res, { fetchImpl: mockFetch, pools: FALLBACK_POOLS }));
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}`;

  try {
    // 1. GET & HEAD checks
    for (const p of ["/", "/sitemap.xml", "/api/health", "/.well-known/x402.json", "/.well-known/mcp.json", "/openapi.json", "/llms.txt", "/badge.svg", "/report", "/compare/base-vs-arbitrum-usdc-yield"]) {
      const g = await fetch(base + p);
      assert.equal(g.status, 200, `GET ${p} failed`);
      const h = await fetch(base + p, { method: "HEAD" });
      assert.equal(h.status, 200, `HEAD ${p} failed`);
    }

    // 2. Free API & sample batch prices
    const yRes = await fetch(`${base}/api/yields?chain=Base&asset=USDC&capital=5000&days=30`);
    assert.equal(yRes.status, 200);
    const yJson = await yRes.json();
    assert.ok(yJson.topPools.length > 0);

    const sampleBatch = await fetch(`${base}/api/sample/batch-prices?coins=BTC,ETH,BASE:USDC&timestamps=1764547200,1765152000`);
    assert.equal(sampleBatch.status, 200);
    const sampleBatchJson = await sampleBatch.json();
    assert.equal(sampleBatchJson.mode, "batch_prices_sample");
    assert.equal(sampleBatchJson.coinCount, 3);

    // 3. 402-first + paid settlement (/api/yield-oracle & /api/batch-prices)
    const unpaidBatch = await fetch(`${base}/api/batch-prices`);
    assert.equal(unpaidBatch.status, 402);
    assert.ok(unpaidBatch.headers.get("payment-required"));

    const paidSig = Buffer.from(JSON.stringify({ x402Version: 2, payload: { sig: "test" } })).toString("base64");
    const badBatchPaid = await fetch(`${base}/api/batch-prices?coins=bad_id`, {
      headers: { "PAYMENT-SIGNATURE": paidSig },
    });
    assert.equal(badBatchPaid.status, 400);

    const paidBatch = await fetch(`${base}/api/batch-prices`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "PAYMENT-SIGNATURE": paidSig },
      body: JSON.stringify({ coins: "BTC,ETH,BASE:USDC", timestamps: "1764547200,1765152000" }),
    });
    assert.equal(paidBatch.status, 200);
    const paidBatchJson = await paidBatch.json();
    assert.equal(paidBatchJson.mode, "batch_historical_prices");
    assert.equal(paidBatchJson.payment.ok, true);

    const sampleBlock = await fetch(`${base}/api/sample/block-by-timestamp?chain=base&timestamp=1733800000`);
    assert.equal(sampleBlock.status, 200);
    const sampleBlockJson = await sampleBlock.json();
    assert.equal(sampleBlockJson.mode, "block_by_timestamp_sample");
    assert.equal(sampleBlockJson.blockHeight, 23505325);

    const unpaidBlock = await fetch(`${base}/api/block-by-timestamp`);
    assert.equal(unpaidBlock.status, 402);
    assert.ok(unpaidBlock.headers.get("payment-required"));

    const badBlockPaid = await fetch(`${base}/api/block-by-timestamp?chain=badchain`, {
      headers: { "PAYMENT-SIGNATURE": paidSig },
    });
    assert.equal(badBlockPaid.status, 400);

    const paidBlock = await fetch(`${base}/api/block-by-timestamp?chain=base&timestamp=1733800000`, {
      headers: { "PAYMENT-SIGNATURE": paidSig },
    });
    assert.equal(paidBlock.status, 200);
    const paidBlockJson = await paidBlock.json();
    assert.equal(paidBlockJson.mode, "block_by_timestamp");
    assert.equal(paidBlockJson.blockHeight, 23505325);
    assert.equal(paidBlockJson.payment.ok, true);

    const unpaid = await fetch(`${base}/api/yield-oracle?chain=Base&asset=USDC`);
    assert.equal(unpaid.status, 402);
    assert.ok(unpaid.headers.get("payment-required"));
    assert.ok((unpaid.headers.get("access-control-expose-headers") || "").includes("PAYMENT-REQUIRED"));
    const body402 = await unpaid.json();
    assert.ok(body402.extensions?.bazaar?.schema);

    const paid = await fetch(`${base}/api/yield-oracle?chain=Base&asset=USDC&capital=10000&days=30`, {
      headers: { "PAYMENT-SIGNATURE": paidSig },
    });
    assert.equal(paid.status, 200);
    assert.ok(paid.headers.get("payment-response"));
    const paidJson = await paid.json();
    assert.equal(paidJson.mode, "yield_oracle");
    assert.equal(paidJson.payment.ok, true);

    // 4. 5-chain tx verification & ZIP download
    const txRes = await fetch(`${base}/api/verify-tx`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chain: "arbitrum", txHash: "0x" + "cd".repeat(32) }),
    });
    assert.equal(txRes.status, 200);
    const txJson = await txRes.json();
    assert.equal(txJson.ok, true);
    assert.equal(verifyKitToken(txJson.token).valid, true);

    const dlRes = await fetch(txJson.downloadUrl);
    assert.equal(dlRes.status, 200);
    const zipBuf = Buffer.from(await dlRes.arrayBuffer());
    assert.equal(zipBuf.subarray(0, 2).toString("utf8"), "PK");
    assert.ok(buildZipBuffer().length > 1000);

    // 5. MCP tools/list & annotations
    const mcpList = await fetch(`${base}/mcp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    });
    const mcpJson = await mcpList.json();
    assert.equal(mcpJson.result.tools.length, 7);
    for (const t of mcpJson.result.tools) {
      assert.equal(t.annotations?.readOnlyHint, true);
      assert.equal(t.inputSchema?.additionalProperties, false);
    }
    console.log("PASS testHttpRouterAndX402AndZip");
  } finally {
    server.close();
  }
}

async function testCliStdio() {
  const child = spawn("node", [path.join(ROOT, "bin/cli.mjs"), "--stdio"], { stdio: ["pipe", "pipe", "pipe"] });
  const out = await new Promise((resolve, reject) => {
    let buf = "";
    const timer = setTimeout(() => reject(new Error("stdio timeout")), 5000);
    child.stdout.on("data", (d) => {
      buf += d.toString("utf8");
      if (buf.includes("\n")) {
        clearTimeout(timer);
        resolve(buf.trim());
      }
    });
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 42, method: "tools/list" }) + "\n");
  });
  child.kill();
  const parsed = JSON.parse(out);
  assert.equal(parsed.id, 42);
  assert.equal(parsed.result.tools.length, 7);
  console.log("PASS testCliStdio");
}

await testAnalyzerAndTraps();
await testBatchHistoricalPrices();
await testBlockByTimestamp();
await testHttpRouterAndX402AndZip();
await testCliStdio();
console.log("ALL YIELDPULSE TESTS PASSED");
