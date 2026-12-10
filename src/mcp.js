/**
 * Streamable HTTP & stdio MCP Server for YieldPulse x402.
 */

import { runYieldAnalysis } from "./analyzer.js";
import { parseBatchPriceInput, runBatchHistoricalPrices } from "./batchPrices.js";
import { parseBlockByTimestampInput, runBlockByTimestamp } from "./blockOracle.js";
import { PRICING, SERVICE_ID, SERVICE_NAME, SERVICE_VERSION } from "./config.js";
import { getKitManifest } from "./txVerifier.js";
import { buildPaymentRequiredBody, encodeBase64Json, extractPaymentHeader, verifyAndSettleX402 } from "./x402.js";

const TOOL_LIST = [
  {
    name: "scan_live_yields_free",
    description:
      "Scan live multi-chain DeFi & stablecoin pools (Base, Arbitrum, Optimism, Polygon, Ethereum, Solana) and rank them by Net APY after gas & bridge friction, TVL depth, and reward-dependency risk grade.",
    annotations: {
      title: "Free Live Multi-Chain Yield Scan",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        chain: { type: "string", description: "Chain filter (Base, Arbitrum, Optimism, Polygon, Ethereum, Solana, All)" },
        asset: { type: "string", description: "Token symbol filter (e.g. USDC, USDT, ETH, ALL)" },
        capital: { type: "number", description: "Deposit capital in USD (default 5000)" },
        days: { type: "number", description: "Holding duration in days (default 30)" },
        minTvl: { type: "number", description: "Minimum pool TVL in USD (default 1000000)" },
        limit: { type: "number", description: "Max pools returned (default 10)" },
      },
    },
  },
  {
    name: "inspect_treasury_kit",
    description:
      "Inspect the YieldPulse Autonomous Treasury & Yield Bot Kit file manifest ($29 ZIP kit with live monitor, anti-thrashing rebalance gate, and ERC-4626 reader).",
    annotations: {
      title: "List Treasury Bot Kit Files",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {},
    },
  },
  {
    name: "yield_oracle_paid",
    description:
      "Full cross-chain treasury allocation oracle ($0.01 Base USDC via x402): returns 6-chain Net-APY comparison matrix, 3-tier Core/Satellite/Reserve split, gas break-even capital threshold, and rebalance triggers.",
    annotations: {
      title: "Cross-Chain Treasury Allocation Oracle (x402)",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        chain: { type: "string", description: "Primary chain (Base, Arbitrum, Optimism, Polygon, Ethereum, Solana, All)" },
        asset: { type: "string", description: "Asset symbol (USDC, USDT, ETH, ALL)" },
        capital: { type: "number", description: "Capital in USD (default 10000)" },
        days: { type: "number", description: "Holding duration in days (default 30)" },
        minTvl: { type: "number", description: "Minimum TVL in USD (default 1000000)" },
      },
    },
  },
  {
    name: "sample_batch_prices_free",
    description:
      "Free sample of DefiLlama batch historical token prices across up to 3 coins and 4 timestamps with return %, max drawdown, and period volatility.",
    annotations: {
      title: "Free Sample Batch Historical Token Prices",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        coins: { type: "string", description: "Comma-separated coin IDs or aliases (e.g. BTC,ETH,BASE:USDC)" },
        timestamps: { type: "string", description: "Optional comma-separated Unix timestamps or ISO dates" },
        searchWidth: { type: "string", description: "Lookup window (1h, 4h, 6h, 12h, 24h)" },
      },
    },
  },
  {
    name: "batch_historical_prices_paid",
    description:
      "Batch historical token prices by DefiLlama ($0.005 Base USDC via x402): query up to 10 coins x 24 timestamps with computed return %, max drawdown %, range spread, and equal-weight basket summary.",
    annotations: {
      title: "Batch Historical Token Prices Oracle (x402)",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        coins: { type: "string", description: "Comma-separated DefiLlama coin IDs or aliases (BTC, ETH, SOL, BASE:USDC, coingecko:bitcoin)" },
        timestamps: { type: "string", description: "Comma-separated Unix timestamps or ISO dates (max 24)" },
        searchWidth: { type: "string", description: "Lookup window (1h, 4h, 6h, 12h, 24h)" },
      },
    },
  },
  {
    name: "sample_block_by_timestamp_free",
    description:
      "Free sample lookup of the closest block number to a Unix timestamp or ISO date on Base, Ethereum, Arbitrum, Optimism, Polygon, BSC, or Avalanche via DefiLlama.",
    annotations: {
      title: "Free Sample Block by Timestamp",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        chain: { type: "string", description: "Chain slug (base, ethereum, arbitrum, optimism, polygon, bsc, avax)" },
        timestamp: { type: "string", description: "Unix seconds or ISO date string" },
      },
    },
  },
  {
    name: "block_by_timestamp_paid",
    description:
      "Closest block number by Unix timestamp or ISO date via DefiLlama ($0.005 Base USDC via x402): resolves up to 6 timestamps per call across Base, Ethereum, Arbitrum, Optimism, Polygon, BSC, and Avalanche.",
    annotations: {
      title: "Block by Timestamp Oracle (x402)",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        chain: { type: "string", description: "Chain slug (base, ethereum, arbitrum, optimism, polygon, bsc, avax)" },
        timestamp: { type: "string", description: "Single Unix timestamp or ISO date" },
        timestamps: { type: "string", description: "Optional comma-separated list of up to 6 Unix timestamps or ISO dates" },
      },
    },
  },
];

function jsonRpcResult(id, result) {
  return { jsonrpc: "2.0", id: id ?? null, result };
}

function jsonRpcError(id, code, message, data = undefined) {
  const error = { code, message };
  if (data !== undefined) error.data = data;
  return { jsonrpc: "2.0", id: id ?? null, error };
}

export async function handleMcpRequest({ body, headers = {}, baseUrl }, deps = {}) {
  if (!body || typeof body !== "object") {
    return { status: 400, body: jsonRpcError(null, -32600, "Invalid JSON-RPC request") };
  }

  const { id, method, params = {} } = body;

  if (method === "initialize") {
    return {
      status: 200,
      body: jsonRpcResult(id, {
        protocolVersion: "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: SERVICE_ID, title: SERVICE_NAME, version: SERVICE_VERSION },
      }),
    };
  }

  if (method === "notifications/initialized" || method === "ping") {
    return { status: 200, body: jsonRpcResult(id, {}) };
  }

  if (method === "tools/list") {
    return { status: 200, body: jsonRpcResult(id, { tools: TOOL_LIST }) };
  }

  if (method === "tools/call") {
    const toolName = params?.name;
    const args = params?.arguments || {};

    try {
      if (toolName === "scan_live_yields_free") {
        const result = await runYieldAnalysis({ ...args, deep: false }, deps);
        return {
          status: 200,
          body: jsonRpcResult(id, {
            content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
            structuredContent: result,
          }),
        };
      }

      if (toolName === "inspect_treasury_kit") {
        const manifest = getKitManifest();
        return {
          status: 200,
          body: jsonRpcResult(id, {
            content: [{ type: "text", text: JSON.stringify(manifest, null, 2) }],
            structuredContent: manifest,
          }),
        };
      }

      if (toolName === "sample_batch_prices_free") {
        const result = await runBatchHistoricalPrices({ ...args, sample: true }, deps);
        return {
          status: 200,
          body: jsonRpcResult(id, {
            content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
            structuredContent: result,
          }),
        };
      }

      if (toolName === "batch_historical_prices_paid") {
        const paymentPayload = extractPaymentHeader(headers, params?._meta);
        const resourceUrl = `${baseUrl}/api/batch-prices`;
        const description =
          "Batch historical token prices by DefiLlama across up to 10 coins and 24 timestamps ($0.005 Base USDC)";
        if (!paymentPayload) {
          const reqBody = buildPaymentRequiredBody({
            amountAtomic: PRICING.batchPricesAtomic,
            resourceUrl,
            description,
          });
          return {
            status: 200,
            body: jsonRpcError(id, 402, "Payment Required ($0.005 Base USDC via x402)", reqBody),
            extraHeaders: { "PAYMENT-REQUIRED": encodeBase64Json(reqBody) },
          };
        }

        parseBatchPriceInput(args);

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
          const reqBody = buildPaymentRequiredBody({
            amountAtomic: PRICING.batchPricesAtomic,
            resourceUrl,
            description,
          });
          return {
            status: 200,
            body: jsonRpcError(id, 402, "Payment Verification Failed", { ...reqBody, detail: settlement }),
            extraHeaders: { "PAYMENT-REQUIRED": encodeBase64Json(reqBody) },
          };
        }

        const result = await runBatchHistoricalPrices(args, deps);
        const settleHdr = encodeBase64Json(settlement);
        return {
          status: 200,
          body: jsonRpcResult(id, {
            content: [{ type: "text", text: JSON.stringify({ ...result, payment: settlement }, null, 2) }],
            structuredContent: { ...result, payment: settlement },
          }),
          extraHeaders: { "PAYMENT-RESPONSE": settleHdr, "X-PAYMENT-RESPONSE": settleHdr },
        };
      }

      if (toolName === "sample_block_by_timestamp_free") {
        const result = await runBlockByTimestamp({ ...args, sample: true }, deps);
        return {
          status: 200,
          body: jsonRpcResult(id, {
            content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
            structuredContent: result,
          }),
        };
      }

      if (toolName === "block_by_timestamp_paid") {
        const paymentPayload = extractPaymentHeader(headers, params?._meta);
        const resourceUrl = `${baseUrl}/api/block-by-timestamp`;
        const description =
          "Closest block number by Unix timestamp or ISO date via DefiLlama across Base, Ethereum, Arbitrum, Optimism, Polygon, BSC, and Avalanche ($0.005 Base USDC)";
        if (!paymentPayload) {
          const reqBody = buildPaymentRequiredBody({
            amountAtomic: PRICING.blockByTimestampAtomic,
            resourceUrl,
            description,
          });
          return {
            status: 200,
            body: jsonRpcError(id, 402, "Payment Required ($0.005 Base USDC via x402)", reqBody),
            extraHeaders: { "PAYMENT-REQUIRED": encodeBase64Json(reqBody) },
          };
        }

        parseBlockByTimestampInput(args);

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
          const reqBody = buildPaymentRequiredBody({
            amountAtomic: PRICING.blockByTimestampAtomic,
            resourceUrl,
            description,
          });
          return {
            status: 200,
            body: jsonRpcError(id, 402, "Payment Verification Failed", { ...reqBody, detail: settlement }),
            extraHeaders: { "PAYMENT-REQUIRED": encodeBase64Json(reqBody) },
          };
        }

        const result = await runBlockByTimestamp(args, deps);
        const settleHdr = encodeBase64Json(settlement);
        return {
          status: 200,
          body: jsonRpcResult(id, {
            content: [{ type: "text", text: JSON.stringify({ ...result, payment: settlement }, null, 2) }],
            structuredContent: { ...result, payment: settlement },
          }),
          extraHeaders: { "PAYMENT-RESPONSE": settleHdr, "X-PAYMENT-RESPONSE": settleHdr },
        };
      }

      if (toolName === "yield_oracle_paid") {
        const paymentPayload = extractPaymentHeader(headers, params?._meta);
        const resourceUrl = `${baseUrl}/api/yield-oracle`;
        const description = "Full cross-chain treasury allocation matrix & rebalance oracle ($0.01 Base USDC)";
        if (!paymentPayload) {
          const reqBody = buildPaymentRequiredBody({
            amountAtomic: PRICING.yieldOracleAtomic,
            resourceUrl,
            description,
          });
          return {
            status: 200,
            body: jsonRpcError(id, 402, "Payment Required ($0.01 Base USDC via x402)", reqBody),
            extraHeaders: { "PAYMENT-REQUIRED": encodeBase64Json(reqBody) },
          };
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
          const reqBody = buildPaymentRequiredBody({
            amountAtomic: PRICING.yieldOracleAtomic,
            resourceUrl,
            description,
          });
          return {
            status: 200,
            body: jsonRpcError(id, 402, "Payment Verification Failed", { ...reqBody, detail: settlement }),
            extraHeaders: { "PAYMENT-REQUIRED": encodeBase64Json(reqBody) },
          };
        }

        const result = await runYieldAnalysis({ ...args, deep: true }, deps);
        const settleHdr = encodeBase64Json(settlement);
        return {
          status: 200,
          body: jsonRpcResult(id, {
            content: [{ type: "text", text: JSON.stringify({ ...result, payment: settlement }, null, 2) }],
            structuredContent: { ...result, payment: settlement },
          }),
          extraHeaders: { "PAYMENT-RESPONSE": settleHdr, "X-PAYMENT-RESPONSE": settleHdr },
        };
      }

      return { status: 200, body: jsonRpcError(id, -32601, `Unknown tool: ${toolName}`) };
    } catch (err) {
      return { status: 200, body: jsonRpcError(id, -32602, err?.message || "Invalid tool arguments") };
    }
  }

  return { status: 200, body: jsonRpcError(id, -32601, `Method not found: ${method}`) };
}
