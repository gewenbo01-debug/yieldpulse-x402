/**
 * Machine-readable discovery documents for YieldPulse x402.
 */

import { PAY_TO_ADDRESS, PRICING, SERVICE_ID, SERVICE_NAME, SERVICE_VERSION, YIELDPULSE_GUIDES } from "./config.js";

export function buildX402Discovery(baseUrl) {
  return {
    version: 2,
    service: SERVICE_ID,
    name: SERVICE_NAME,
    network: "eip155:8453",
    payTo: PAY_TO_ADDRESS,
    resources: [
      `${baseUrl}/api/yield-oracle`,
      `${baseUrl}/api/batch-prices`,
      `${baseUrl}/api/block-by-timestamp`,
    ],
    endpoints: [
      {
        path: "/api/yield-oracle",
        method: "GET",
        priceUsd: "0.01",
        amountAtomic: PRICING.yieldOracleAtomic,
        description:
          "Live multi-chain DeFi & stablecoin Net-APY allocation oracle with gas-breakeven math, 3-tier treasury split, and rebalance triggers ($0.01 Base USDC).",
      },
      {
        path: "/api/batch-prices",
        method: "GET",
        priceUsd: "0.005",
        amountAtomic: PRICING.batchPricesAtomic,
        description:
          "Batch historical token prices by DefiLlama for up to 10 coins x 24 timestamps with return %, max drawdown %, and volatility ($0.005 Base USDC).",
      },
      {
        path: "/api/block-by-timestamp",
        method: "GET",
        priceUsd: "0.005",
        amountAtomic: PRICING.blockByTimestampAtomic,
        description:
          "Closest EVM block height to a Unix timestamp or ISO date across Base, Ethereum, Arbitrum, Optimism, Polygon, BSC, and Avalanche via DefiLlama ($0.005 Base USDC).",
      },
    ],
    freeEndpoints: [
      "/api/health",
      "/api/yields",
      "/api/sample/batch-prices",
      "/api/sample/block-by-timestamp",
      "/api/kit-manifest",
      "/mcp",
    ],
  };
}

export function buildOpenApiSpec(baseUrl) {
  return {
    openapi: "3.1.0",
    info: {
      title: SERVICE_NAME,
      version: SERVICE_VERSION,
      description:
        "Live multi-chain DeFi & Stablecoin Net-APY Oracle, Gas-Breakeven Calculator, and Treasury Risk Screener across Base, Arbitrum, Optimism, Polygon, Ethereum, and Solana.",
      "x-guidance":
        "Use FREE GET /api/yields, GET /api/sample/batch-prices, and GET /api/sample/block-by-timestamp for live previews. Use PAID GET /api/yield-oracle ($0.01 Base USDC), PAID GET /api/batch-prices ($0.005 Base USDC), and PAID GET /api/block-by-timestamp ($0.005 Base USDC) for full multi-chain data.",
      contact: {
        name: "GeWenbo (gewenbo.eth)",
        url: "https://psyverse.fun/payment",
      },
    },
    servers: [{ url: baseUrl }],
    paths: {
      "/api/health": {
        get: { operationId: "healthCheck", summary: "Service health", security: [], responses: { 200: { description: "OK" } } },
      },
      "/api/yields": {
        get: {
          operationId: "scanLiveYieldsFree",
          summary: "Free live DeFi & stablecoin Net-APY scan after gas & bridge friction",
          security: [],
          parameters: [
            { name: "chain", in: "query", required: false, schema: { type: "string" } },
            { name: "asset", in: "query", required: false, schema: { type: "string" } },
            { name: "capital", in: "query", required: false, schema: { type: "number" } },
            { name: "days", in: "query", required: false, schema: { type: "number" } },
            { name: "minTvl", in: "query", required: false, schema: { type: "number" } },
          ],
          responses: { 200: { description: "Live gas-adjusted yield ranking" } },
        },
      },
      "/api/sample/batch-prices": {
        get: {
          operationId: "sampleBatchPricesFree",
          summary: "Free sample of DefiLlama batch historical token prices (up to 3 coins x 4 timestamps)",
          security: [],
          parameters: [
            { name: "coins", in: "query", required: false, schema: { type: "string" } },
            { name: "timestamps", in: "query", required: false, schema: { type: "string" } },
            { name: "searchWidth", in: "query", required: false, schema: { type: "string" } },
          ],
          responses: { 200: { description: "Sample batch historical token prices & return analytics" } },
        },
      },
      "/api/batch-prices": {
        get: {
          operationId: "batchHistoricalPricesPaid",
          summary: "Batch historical token prices by DefiLlama across up to 10 coins & 24 timestamps ($0.005 Base USDC via x402)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.005", currency: "USD" },
          },
          parameters: [
            { name: "coins", in: "query", required: false, schema: { type: "string" } },
            { name: "timestamps", in: "query", required: false, schema: { type: "string" } },
            { name: "searchWidth", in: "query", required: false, schema: { type: "string" } },
          ],
          responses: {
            200: { description: "Batch historical token prices, return %, drawdown %, and volatility" },
            402: { description: "x402 Payment Required" },
          },
        },
      },
      "/api/sample/block-by-timestamp": {
        get: {
          operationId: "sampleBlockByTimestampFree",
          summary: "Free sample lookup of closest block height for a Unix timestamp on Base/Ethereum/Arbitrum/Optimism/Polygon/BSC/Avax",
          security: [],
          parameters: [
            { name: "chain", in: "query", required: false, schema: { type: "string" } },
            { name: "timestamp", in: "query", required: false, schema: { type: "string" } },
          ],
          responses: { 200: { description: "Closest block number and drift seconds" } },
        },
      },
      "/api/block-by-timestamp": {
        get: {
          operationId: "blockByTimestampPaid",
          summary: "Closest block number to a Unix timestamp or ISO date (up to 6 timestamps per call) via DefiLlama ($0.005 Base USDC via x402)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.005", currency: "USD" },
          },
          parameters: [
            { name: "chain", in: "query", required: false, schema: { type: "string" } },
            { name: "timestamp", in: "query", required: false, schema: { type: "string" } },
            { name: "timestamps", in: "query", required: false, schema: { type: "string" } },
          ],
          responses: {
            200: { description: "Closest block height(s), block timestamp, drift, and explorer links" },
            402: { description: "x402 Payment Required" },
          },
        },
      },
      "/api/yield-oracle": {
        get: {
          operationId: "yieldOraclePaid",
          summary: "Full multi-chain treasury allocation plan & rebalance triggers ($0.01 Base USDC via x402)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.01", currency: "USD" },
          },
          parameters: [
            { name: "chain", in: "query", required: false, schema: { type: "string" } },
            { name: "asset", in: "query", required: false, schema: { type: "string" } },
            { name: "capital", in: "query", required: false, schema: { type: "number" } },
            { name: "days", in: "query", required: false, schema: { type: "number" } },
          ],
          responses: {
            200: { description: "Full cross-chain treasury allocation & rebalance oracle" },
            402: { description: "x402 Payment Required" },
          },
        },
      },
      "/api/verify-tx": {
        post: {
          operationId: "verifyTreasuryKitOrder",
          summary: "Verify 5-chain USDC/USDT txHash ($29+) and issue Treasury Kit ZIP download token",
          security: [],
          responses: { 200: { description: "Treasury Kit token issued" } },
        },
      },
    },
  };
}

export function buildMcpDiscovery(baseUrl) {
  return {
    mcpVersion: "2024-11-05",
    name: SERVICE_NAME,
    serverId: SERVICE_ID,
    version: SERVICE_VERSION,
    transport: "streamable-http",
    endpoint: `${baseUrl}/mcp`,
    openapi: `${baseUrl}/openapi.json`,
    x402: `${baseUrl}/.well-known/x402.json`,
    tools: [
      "scan_live_yields_free",
      "sample_batch_prices_free",
      "sample_block_by_timestamp_free",
      "inspect_treasury_kit",
      "yield_oracle_paid",
      "batch_historical_prices_paid",
      "block_by_timestamp_paid",
    ],
  };
}

export function buildLlmsTxt(baseUrl) {
  return [
    `# ${SERVICE_NAME}`,
    "",
    "> Live multi-chain DeFi & stablecoin Net-APY oracle across 14,900+ pools—exposing gas drag, emission traps, and cross-chain yield spreads.",
    "",
    "## Free Endpoints",
    `- Web Calculator UI: ${baseUrl}/`,
    `- Shareable Yield Report: ${baseUrl}/report?chain=Base&asset=USDC&capital=5000&days=30`,
    `- Live APY Badge (SVG): ${baseUrl}/badge.svg?chain=Base&asset=USDC`,
    `- Live Yield API: ${baseUrl}/api/yields?chain=Base&asset=USDC&capital=5000&days=30`,
    `- Sample Batch Historical Prices API: ${baseUrl}/api/sample/batch-prices?coins=BTC,ETH,BASE:USDC`,
    `- Sample Block by Timestamp API: ${baseUrl}/api/sample/block-by-timestamp?chain=base&timestamp=1733800000`,
    `- Remote MCP (Streamable HTTP): ${baseUrl}/mcp`,
    `- MCP Discovery: ${baseUrl}/.well-known/mcp.json`,
    `- OpenAPI Spec: ${baseUrl}/openapi.json`,
    "",
    "## Paid Endpoints (x402 Base USDC)",
    `- Multi-Chain Treasury Allocation Oracle ($0.01 USDC): ${baseUrl}/api/yield-oracle?chain=Base&asset=USDC&capital=10000&days=30`,
    `- Batch Historical Token Prices & Backtest Oracle ($0.005 USDC): ${baseUrl}/api/batch-prices?coins=BTC,ETH,BASE:USDC&searchWidth=6h`,
    `- Block by Timestamp Oracle ($0.005 USDC): ${baseUrl}/api/block-by-timestamp?chain=base&timestamp=1733800000`,
    "",
    "## Autonomous Treasury & Yield Bot Kit ($29 USDC/USDT on 5 chains or PayPal)",
    `- Bundle Manifest: ${baseUrl}/api/kit-manifest`,
    `- On-Chain Verify: POST ${baseUrl}/api/verify-tx`,
    `- Sovereign Payment Portal: https://psyverse.fun/payment`,
    "",
    "## Stablecoin & DeFi Yield Comparisons",
    ...YIELDPULSE_GUIDES.map((g) => `- ${g.title}: ${baseUrl}/compare/${g.slug}`),
    "",
  ].join("\n");
}

export function buildSitemapXml(baseUrl) {
  const urls = [`${baseUrl}/`, `${baseUrl}/report`, ...YIELDPULSE_GUIDES.map((g) => `${baseUrl}/compare/${g.slug}`)];
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map((u) => `  <url><loc>${u}</loc><changefreq>daily</changefreq></url>`),
    "</urlset>",
  ].join("\n");
}

export function buildRobotsTxt(baseUrl) {
  return [
    "User-agent: *",
    "Allow: /",
    "User-agent: GPTBot",
    "Allow: /",
    "User-agent: ClaudeBot",
    "Allow: /",
    "User-agent: PerplexityBot",
    "Allow: /",
    `Sitemap: ${baseUrl}/sitemap.xml`,
    "",
  ].join("\n");
}
