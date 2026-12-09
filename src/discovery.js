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
    resources: [`${baseUrl}/api/yield-oracle`],
    endpoints: [
      {
        path: "/api/yield-oracle",
        method: "GET",
        priceUsd: "0.01",
        amountAtomic: PRICING.yieldOracleAtomic,
        description:
          "Live multi-chain DeFi & stablecoin Net-APY allocation oracle with gas-breakeven math, 3-tier treasury split, and rebalance triggers ($0.01 Base USDC).",
      },
    ],
    freeEndpoints: ["/api/health", "/api/yields", "/api/kit-manifest", "/mcp"],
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
        "Use FREE GET /api/yields?chain=Base&asset=USDC&capital=5000&days=30 for ranked live yields & risk grades. Use PAID GET /api/yield-oracle?chain=Base&asset=USDC&capital=10000&days=30 ($0.01 Base USDC via x402) for cross-chain net-yield matrix, 3-tier allocation plan, and machine rebalance triggers.",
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
    tools: ["scan_live_yields_free", "inspect_treasury_kit", "yield_oracle_paid"],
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
    `- Remote MCP (Streamable HTTP): ${baseUrl}/mcp`,
    `- MCP Discovery: ${baseUrl}/.well-known/mcp.json`,
    `- OpenAPI Spec: ${baseUrl}/openapi.json`,
    "",
    "## Paid Endpoints (x402 Base USDC)",
    `- Multi-Chain Treasury Allocation Oracle ($0.01 USDC): ${baseUrl}/api/yield-oracle?chain=Base&asset=USDC&capital=10000&days=30`,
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
