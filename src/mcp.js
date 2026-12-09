/**
 * Streamable HTTP & stdio MCP Server for YieldPulse x402.
 */

import { runYieldAnalysis } from "./analyzer.js";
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
