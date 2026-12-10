/**
 * HTTP Router for YieldPulse x402 (Vercel Serverless + Node HTTP).
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runYieldAnalysis } from "./analyzer.js";
import { parseBatchPriceInput, runBatchHistoricalPrices } from "./batchPrices.js";
import { parseBlockByTimestampInput, runBlockByTimestamp } from "./blockOracle.js";
import { CANONICAL_URL, PRICING, SERVICE_ID, SERVICE_VERSION, YIELDPULSE_GUIDES } from "./config.js";
import {
  buildLlmsTxt,
  buildMcpDiscovery,
  buildOpenApiSpec,
  buildRobotsTxt,
  buildSitemapXml,
  buildX402Discovery,
} from "./discovery.js";
import { handleMcpRequest } from "./mcp.js";
import { renderBadgeSvg, renderComparePage, renderHomePage, renderReportPage } from "./pages.js";
import { buildZipBuffer, getKitManifest, verifyKitToken, verifyOnChainStablecoinOrder } from "./txVerifier.js";
import { buildPaymentRequiredBody, encodeBase64Json, extractPaymentHeader, verifyAndSettleX402 } from "./x402.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ICON_PATH = path.resolve(__dirname, "../public/icon.svg");
const OG_IMAGE_PATH = path.resolve(__dirname, "../public/og.png");

function getBaseUrl(req) {
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  if (!host) return CANONICAL_URL;
  const proto =
    req.headers["x-forwarded-proto"] ||
    (String(host).startsWith("127.0.0.1") || String(host).startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

function corsHeaders(extra = {}) {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS, HEAD",
    "Access-Control-Allow-Headers": "Content-Type, PAYMENT-SIGNATURE, X-PAYMENT, Mcp-Session-Id",
    "Access-Control-Expose-Headers": "PAYMENT-REQUIRED, PAYMENT-RESPONSE, X-PAYMENT-RESPONSE",
    ...extra,
  };
}

function send(res, status, contentType, body, extraHeaders = {}, isHead = false) {
  res.writeHead(status, corsHeaders({ "Content-Type": contentType, ...extraHeaders }));
  res.end(isHead ? undefined : body);
}

function sendJson(res, status, data, extraHeaders = {}, isHead = false) {
  send(res, status, "application/json; charset=utf-8", JSON.stringify(data, null, 2), extraHeaders, isHead);
}

function sendHtml(res, status, html, isHead = false) {
  send(res, status, "text/html; charset=utf-8", html, {}, isHead);
}

function sendText(res, status, text, contentType = "text/plain; charset=utf-8", isHead = false) {
  send(res, status, contentType, text, {}, isHead);
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return {};
  return JSON.parse(raw);
}

export async function routeRequest(req, res, deps = {}) {
  const rawMethod = (req.method || "GET").toUpperCase();
  const isHead = rawMethod === "HEAD";
  const method = isHead ? "GET" : rawMethod;

  if (rawMethod === "OPTIONS") {
    return send(res, 204, "text/plain; charset=utf-8", "");
  }

  const baseUrl = getBaseUrl(req);
  const urlObj = new URL(req.url || "/", baseUrl);
  const pathname = urlObj.pathname;
  const query = Object.fromEntries(urlObj.searchParams.entries());

  if (pathname === "/icon.svg" && method === "GET") {
    return sendText(res, 200, fs.readFileSync(ICON_PATH, "utf8"), "image/svg+xml; charset=utf-8", isHead);
  }

  if (pathname === "/og.png" && method === "GET" && fs.existsSync(OG_IMAGE_PATH)) {
    return send(res, 200, "image/png", fs.readFileSync(OG_IMAGE_PATH), {}, isHead);
  }

  if (pathname === "/api/health" && method === "GET") {
    return sendJson(res, 200, { ok: true, service: SERVICE_ID, version: SERVICE_VERSION }, {}, isHead);
  }

  if ((pathname === "/.well-known/x402.json" || pathname === "/.well-known/x402") && method === "GET") {
    return sendJson(res, 200, buildX402Discovery(baseUrl), {}, isHead);
  }

  if (pathname === "/.well-known/mcp.json" && method === "GET") {
    return sendJson(res, 200, buildMcpDiscovery(baseUrl), {}, isHead);
  }

  if (pathname === "/openapi.json" && method === "GET") {
    return sendJson(res, 200, buildOpenApiSpec(baseUrl), {}, isHead);
  }

  if (pathname === "/llms.txt" && method === "GET") {
    return sendText(res, 200, buildLlmsTxt(baseUrl), "text/plain; charset=utf-8", isHead);
  }

  if (pathname === "/robots.txt" && method === "GET") {
    return sendText(res, 200, buildRobotsTxt(baseUrl), "text/plain; charset=utf-8", isHead);
  }

  if (pathname === "/sitemap.xml" && method === "GET") {
    return sendText(res, 200, buildSitemapXml(baseUrl), "application/xml; charset=utf-8", isHead);
  }

  if (pathname === "/api/kit-manifest" && method === "GET") {
    return sendJson(res, 200, getKitManifest(), {}, isHead);
  }

  if (pathname === "/api/yields" && (method === "GET" || rawMethod === "POST")) {
    let body = {};
    if (rawMethod === "POST") {
      try {
        body = await readJsonBody(req);
      } catch {
        return sendJson(res, 400, { error: "invalid_json_body" });
      }
    }
    try {
      const report = await runYieldAnalysis(
        {
          chain: body.chain ?? query.chain ?? "Base",
          asset: body.asset ?? query.asset ?? "USDC",
          capital: body.capital ?? query.capital ?? 5000,
          days: body.days ?? query.days ?? 30,
          minTvl: body.minTvl ?? query.minTvl ?? 1000000,
          limit: body.limit ?? query.limit ?? 10,
          includeBridge: body.includeBridge ?? query.includeBridge === "true",
          deep: false,
        },
        deps
      );
      return sendJson(res, 200, report, {}, isHead);
    } catch (err) {
      return sendJson(res, 400, { error: "yield_scan_failed", message: err?.message || "Invalid query" }, {}, isHead);
    }
  }

  if (pathname === "/api/sample/batch-prices" && (method === "GET" || rawMethod === "POST")) {
    let body = {};
    if (rawMethod === "POST") {
      try {
        body = await readJsonBody(req);
      } catch {
        return sendJson(res, 400, { error: "invalid_json_body" });
      }
    }
    try {
      const report = await runBatchHistoricalPrices(
        {
          coins: body.coins ?? query.coins ?? "BTC,ETH,BASE:USDC",
          timestamps: body.timestamps ?? query.timestamps,
          searchWidth: body.searchWidth ?? query.searchWidth ?? "6h",
          sample: true,
        },
        deps
      );
      return sendJson(res, 200, report, {}, isHead);
    } catch (err) {
      return sendJson(res, 400, { error: "invalid_batch_price_input", message: err?.message || "Invalid input" }, {}, isHead);
    }
  }

  if (pathname === "/api/batch-prices" && (method === "GET" || rawMethod === "POST")) {
    const resourceUrl = `${baseUrl}/api/batch-prices`;
    const description =
      "Batch historical token prices by DefiLlama across up to 10 coins and 24 timestamps with return %, drawdown, and volatility ($0.005 Base USDC)";
    const batchBazaarMeta = {
      queryParams: {
        coins: "coingecko:bitcoin,coingecko:ethereum,base:0x833589fcd6edb6e08f4c7c32d4f71b54bda02913",
        searchWidth: "6h",
      },
      querySchema: {
        type: "object",
        properties: {
          coins: {
            type: "string",
            description: "Comma-separated DefiLlama coin IDs or ticker aliases (BTC, ETH, SOL, BASE:USDC, coingecko:bitcoin)",
          },
          timestamps: {
            type: "string",
            description: "Optional comma-separated Unix timestamps or ISO dates (defaults to 7d/3d/1d/now)",
          },
          searchWidth: {
            type: "string",
            description: "Price lookup tolerance window (1h, 4h, 6h, 12h, 24h)",
          },
        },
      },
      outputExample: {
        mode: "batch_historical_prices",
        coinCount: 3,
        totalDataPoints: 12,
        basketSummary: { equalWeightReturnPct: 1.42 },
      },
    };
    const paymentPayload = extractPaymentHeader(req.headers);

    if (!paymentPayload) {
      const body402 = buildPaymentRequiredBody({
        amountAtomic: PRICING.batchPricesAtomic,
        resourceUrl,
        description,
        bazaarMeta: batchBazaarMeta,
      });
      return sendJson(res, 402, body402, { "PAYMENT-REQUIRED": encodeBase64Json(body402) }, isHead);
    }

    let body = {};
    if (rawMethod === "POST") {
      try {
        body = await readJsonBody(req);
      } catch {
        return sendJson(res, 400, { error: "invalid_json_body" });
      }
    }

    const batchInput = {
      coins: body.coins ?? query.coins ?? "BTC,ETH,BASE:USDC",
      timestamps: body.timestamps ?? query.timestamps,
      searchWidth: body.searchWidth ?? query.searchWidth ?? "6h",
    };

    try {
      parseBatchPriceInput(batchInput);
    } catch (err) {
      return sendJson(res, 400, { error: "invalid_batch_price_input", message: err?.message || "Invalid input" });
    }

    const settlement = await verifyAndSettleX402(
      {
        paymentPayload,
        amountAtomic: PRICING.batchPricesAtomic,
        resourceUrl,
        description,
      },
      deps
    );
    if (!settlement.ok) {
      const body402 = buildPaymentRequiredBody({
        amountAtomic: PRICING.batchPricesAtomic,
        resourceUrl,
        description,
        bazaarMeta: batchBazaarMeta,
      });
      return sendJson(
        res,
        402,
        { ...body402, error: "Payment Verification Failed", detail: settlement },
        { "PAYMENT-REQUIRED": encodeBase64Json(body402) }
      );
    }

    try {
      const report = await runBatchHistoricalPrices(batchInput, deps);
      const settleHdr = encodeBase64Json(settlement);
      return sendJson(
        res,
        200,
        { ...report, payment: settlement },
        { "PAYMENT-RESPONSE": settleHdr, "X-PAYMENT-RESPONSE": settleHdr }
      );
    } catch (err) {
      return sendJson(res, 502, { error: "batch_price_upstream_error", message: err?.message || "Upstream fetch failed" });
    }
  }

  if (pathname === "/api/sample/block-by-timestamp" && (method === "GET" || rawMethod === "POST")) {
    let body = {};
    if (rawMethod === "POST") {
      try {
        body = await readJsonBody(req);
      } catch {
        return sendJson(res, 400, { error: "invalid_json_body" });
      }
    }
    try {
      const report = await runBlockByTimestamp(
        {
          chain: body.chain ?? query.chain ?? "base",
          timestamp: body.timestamp ?? query.timestamp ?? body.timestamps ?? query.timestamps,
          sample: true,
        },
        deps
      );
      return sendJson(res, 200, report, {}, isHead);
    } catch (err) {
      return sendJson(res, 400, { error: "invalid_block_timestamp_input", message: err?.message || "Invalid input" }, {}, isHead);
    }
  }

  if (pathname === "/api/block-by-timestamp" && (method === "GET" || rawMethod === "POST")) {
    const resourceUrl = `${baseUrl}/api/block-by-timestamp`;
    const description =
      "Closest block number to a Unix timestamp or ISO date (up to 6 timestamps per call) across Base, Ethereum, Arbitrum, Optimism, Polygon, BSC, and Avalanche via DefiLlama ($0.005 Base USDC)";
    const blockBazaarMeta = {
      queryParams: {
        chain: "base",
        timestamp: "1733800000",
      },
      querySchema: {
        type: "object",
        properties: {
          chain: {
            type: "string",
            description: "Target chain (base, ethereum, arbitrum, optimism, polygon, bsc, avax)",
          },
          timestamp: {
            type: "string",
            description: "Unix seconds or ISO date string",
          },
          timestamps: {
            type: "string",
            description: "Optional comma-separated Unix timestamps or ISO dates (max 6)",
          },
        },
      },
      outputExample: {
        mode: "block_by_timestamp",
        chain: "base",
        requestedTimestamp: 1733800000,
        blockHeight: 23505325,
        blockTimestamp: 1733799997,
        driftSeconds: -3,
      },
    };
    const paymentPayload = extractPaymentHeader(req.headers);

    if (!paymentPayload) {
      const body402 = buildPaymentRequiredBody({
        amountAtomic: PRICING.blockByTimestampAtomic,
        resourceUrl,
        description,
        bazaarMeta: blockBazaarMeta,
      });
      return sendJson(res, 402, body402, { "PAYMENT-REQUIRED": encodeBase64Json(body402) }, isHead);
    }

    let body = {};
    if (rawMethod === "POST") {
      try {
        body = await readJsonBody(req);
      } catch {
        return sendJson(res, 400, { error: "invalid_json_body" });
      }
    }

    const blockInput = {
      chain: body.chain ?? query.chain ?? "base",
      timestamp: body.timestamp ?? query.timestamp,
      timestamps: body.timestamps ?? query.timestamps,
    };

    try {
      parseBlockByTimestampInput(blockInput);
    } catch (err) {
      return sendJson(res, 400, { error: "invalid_block_timestamp_input", message: err?.message || "Invalid input" });
    }

    const settlement = await verifyAndSettleX402(
      {
        paymentPayload,
        amountAtomic: PRICING.blockByTimestampAtomic,
        resourceUrl,
        description,
      },
      deps
    );
    if (!settlement.ok) {
      const body402 = buildPaymentRequiredBody({
        amountAtomic: PRICING.blockByTimestampAtomic,
        resourceUrl,
        description,
        bazaarMeta: blockBazaarMeta,
      });
      return sendJson(
        res,
        402,
        { ...body402, error: "Payment Verification Failed", detail: settlement },
        { "PAYMENT-REQUIRED": encodeBase64Json(body402) }
      );
    }

    try {
      const report = await runBlockByTimestamp(blockInput, deps);
      const settleHdr = encodeBase64Json(settlement);
      return sendJson(
        res,
        200,
        { ...report, payment: settlement },
        { "PAYMENT-RESPONSE": settleHdr, "X-PAYMENT-RESPONSE": settleHdr }
      );
    } catch (err) {
      return sendJson(res, 502, { error: "block_lookup_upstream_error", message: err?.message || "Upstream fetch failed" });
    }
  }

  if (pathname === "/api/yield-oracle" && (method === "GET" || rawMethod === "POST")) {
    const resourceUrl = `${baseUrl}/api/yield-oracle`;
    const description = "Full cross-chain treasury Net-APY allocation matrix & rebalance oracle ($0.01 Base USDC)";
    const paymentPayload = extractPaymentHeader(req.headers);

    if (!paymentPayload) {
      const body402 = buildPaymentRequiredBody({
        amountAtomic: PRICING.yieldOracleAtomic,
        resourceUrl,
        description,
      });
      return sendJson(res, 402, body402, { "PAYMENT-REQUIRED": encodeBase64Json(body402) }, isHead);
    }

    let body = {};
    if (rawMethod === "POST") {
      try {
        body = await readJsonBody(req);
      } catch {
        return sendJson(res, 400, { error: "invalid_json_body" });
      }
    }

    let preReport;
    try {
      preReport = await runYieldAnalysis(
        {
          chain: body.chain ?? query.chain ?? "Base",
          asset: body.asset ?? query.asset ?? "USDC",
          capital: body.capital ?? query.capital ?? 10000,
          days: body.days ?? query.days ?? 30,
          minTvl: body.minTvl ?? query.minTvl ?? 1000000,
          limit: body.limit ?? query.limit ?? 10,
          includeBridge: body.includeBridge ?? query.includeBridge === "true",
          deep: true,
        },
        deps
      );
    } catch (err) {
      return sendJson(res, 400, { error: "invalid_oracle_input", message: err?.message || "Invalid input" });
    }

    const settlement = await verifyAndSettleX402(
      {
        paymentPayload,
        amountAtomic: PRICING.yieldOracleAtomic,
        resourceUrl,
        description,
      },
      deps
    );
    if (!settlement.ok) {
      const body402 = buildPaymentRequiredBody({
        amountAtomic: PRICING.yieldOracleAtomic,
        resourceUrl,
        description,
      });
      return sendJson(
        res,
        402,
        { ...body402, error: "Payment Verification Failed", detail: settlement },
        { "PAYMENT-REQUIRED": encodeBase64Json(body402) }
      );
    }

    const settleHdr = encodeBase64Json(settlement);
    return sendJson(
      res,
      200,
      { ...preReport, payment: settlement },
      { "PAYMENT-RESPONSE": settleHdr, "X-PAYMENT-RESPONSE": settleHdr }
    );
  }

  if (pathname === "/api/verify-tx" && rawMethod === "POST") {
    let body = {};
    try {
      body = await readJsonBody(req);
    } catch {
      return sendJson(res, 400, { error: "invalid_json_body" });
    }
    try {
      const result = await verifyOnChainStablecoinOrder(
        { chain: body.chain, txHash: body.txHash, minUsd: PRICING.kitUsd },
        deps
      );
      if (!result.ok) return sendJson(res, 402, result);
      return sendJson(res, 200, {
        ...result,
        downloadUrl: `${baseUrl}/api/download-kit?token=${encodeURIComponent(result.token)}`,
      });
    } catch (err) {
      return sendJson(res, 502, { ok: false, error: err?.message || "rpc_error" });
    }
  }

  if (pathname === "/api/download-kit" && method === "GET") {
    const check = verifyKitToken(query.token);
    if (!check.valid) {
      return sendJson(res, 403, { error: "invalid_or_missing_token", reason: check.reason }, {}, isHead);
    }
    const zip = buildZipBuffer();
    return send(
      res,
      200,
      "application/zip",
      zip,
      { "Content-Disposition": 'attachment; filename="yieldpulse-treasury-kit-v1.0.zip"' },
      isHead
    );
  }

  if (pathname === "/mcp" && rawMethod === "POST") {
    let body;
    try {
      body = await readJsonBody(req);
    } catch {
      return sendJson(res, 400, { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } });
    }
    const mcpRes = await handleMcpRequest({ body, headers: req.headers, baseUrl }, deps);
    return sendJson(res, mcpRes.status, mcpRes.body, mcpRes.extraHeaders || {});
  }

  if (pathname === "/badge.svg" && method === "GET") {
    try {
      const report = await runYieldAnalysis(
        {
          chain: query.chain || "Base",
          asset: query.asset || "USDC",
          capital: query.capital || 5000,
          days: query.days || 30,
          limit: 3,
          deep: false,
        },
        deps
      );
      return sendText(res, 200, renderBadgeSvg(report), "image/svg+xml; charset=utf-8", isHead);
    } catch {
      return sendText(res, 200, renderBadgeSvg(null), "image/svg+xml; charset=utf-8", isHead);
    }
  }

  if (pathname === "/report" && method === "GET") {
    try {
      const report = await runYieldAnalysis(
        {
          chain: query.chain || "Base",
          asset: query.asset || "USDC",
          capital: query.capital || 5000,
          days: query.days || 30,
          limit: 10,
          deep: true,
        },
        deps
      );
      return sendHtml(res, 200, renderReportPage(report, baseUrl), isHead);
    } catch (err) {
      return sendHtml(
        res,
        400,
        renderReportPage({ error: err?.message || "Invalid query", topPools: [], crossChainMatrix: [] }, baseUrl),
        isHead
      );
    }
  }

  if (pathname.startsWith("/compare/") && method === "GET") {
    const slug = pathname.replace("/compare/", "").replace(/\/+$/, "");
    const guide = YIELDPULSE_GUIDES.find((g) => g.slug === slug);
    if (!guide) return sendJson(res, 404, { error: "Comparison guide not found" }, {}, isHead);
    const report = await runYieldAnalysis(
      { chain: guide.chain || "Base", asset: guide.asset || "USDC", capital: 5000, days: 30, limit: 6, deep: true },
      deps
    );
    return sendHtml(res, 200, renderComparePage(guide, report, baseUrl), isHead);
  }

  if (pathname === "/" && method === "GET") {
    return sendHtml(res, 200, renderHomePage(baseUrl), isHead);
  }

  return sendJson(res, 404, { error: "not_found", path: pathname }, {}, isHead);
}
