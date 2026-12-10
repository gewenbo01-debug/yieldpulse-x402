/**
 * x402 Payment Required (v2 + v1) verification and settlement via PayAI Facilitator on Base Mainnet.
 */

import { BASE_USDC_ADDRESS, FACILITATOR_URL, PAYMENT_PORTAL, PAY_TO_ADDRESS } from "./config.js";

export function buildPaymentRequirements({ amountAtomic, resourceUrl, description }) {
  return {
    scheme: "exact",
    network: "eip155:8453",
    amount: String(amountAtomic),
    asset: BASE_USDC_ADDRESS,
    payTo: PAY_TO_ADDRESS,
    maxTimeoutSeconds: 120,
    extra: {
      name: "USD Coin",
      version: "2",
      resource: resourceUrl,
      description,
    },
  };
}

export function buildPaymentRequiredBody({
  amountAtomic,
  resourceUrl,
  description,
  bazaarMeta = null,
}) {
  const requirements = buildPaymentRequirements({ amountAtomic, resourceUrl, description });
  const priceUsd = (Number(amountAtomic) / 1e6).toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
  const queryParams = bazaarMeta?.queryParams || { chain: "Base", asset: "USDC", capital: "10000", days: "30" };
  const outputExample = bazaarMeta?.outputExample || {
    mode: "yield_oracle",
    chain: "Base",
    asset: "USDC",
    capitalUsd: 10000,
    days: 30,
    bestNetApyPct: 5.79,
    allocationPlan: [
      { tier: "Core (60%)", project: "morpho-blue", symbol: "GTUSDCP", netApyPct: 5.81, grade: "A" },
    ],
  };

  return {
    x402Version: 2,
    error: "Payment Required",
    message: `This endpoint requires $${priceUsd} USDC on Base (eip155:8453) via x402.`,
    resource: {
      url: resourceUrl,
      description,
      mimeType: "application/json",
    },
    accepts: [requirements],
    extensions: {
      bazaar: {
        name: "YieldPulse x402",
        discoverable: true,
        category: "defi-yield",
        tags: ["defi", "stablecoin-yield", "usdc", "base", "arbitrum", "treasury", "x402", "base-usdc"],
        info: {
          input: {
            type: "http",
            method: "GET",
            queryParams,
            headers: {
              "PAYMENT-SIGNATURE": "x402 EIP-3009 USDC payment signature (Base mainnet)",
            },
          },
          output: {
            type: "json",
            example: outputExample,
          },
        },
        schema: {
          $schema: "https://json-schema.org/draft/2020-12/schema",
          type: "object",
          properties: {
            input: {
              type: "object",
              properties: {
                method: { type: "string", const: "GET" },
                queryParams: bazaarMeta?.querySchema || {
                  type: "object",
                  properties: {
                    chain: { type: "string", description: "Target chain (Base, Arbitrum, Optimism, Polygon, Ethereum, Solana, All)" },
                    asset: { type: "string", description: "Asset symbol filter (USDC, USDT, ETH, SUSDS)" },
                    capital: { type: "string", description: "Deposit capital in USD (e.g. 10000)" },
                    days: { type: "string", description: "Holding horizon in days (e.g. 30)" },
                  },
                },
              },
              required: ["method", "queryParams"],
            },
            output: {
              type: "object",
              properties: {
                type: { type: "string", const: "json" },
                example: { type: "object" },
              },
            },
          },
        },
      },
    },
    human_fallback: {
      payment_portal: PAYMENT_PORTAL,
      ens: "gewenbo.eth",
      wallet: PAY_TO_ADDRESS,
      note: "For the $29 Autonomous Treasury & Yield Bot Kit ZIP (monitor + ERC-4626 reader + policy engine), visit psyverse.fun/payment.",
    },
  };
}

export function encodeBase64Json(obj) {
  return Buffer.from(JSON.stringify(obj), "utf8").toString("base64");
}

export function extractPaymentHeader(headers, meta = null) {
  const rawV2 = headers["payment-signature"] || headers["PAYMENT-SIGNATURE"];
  const rawV1 = headers["x-payment"] || headers["X-PAYMENT"];
  const metaPay = meta?.["x402/payment"];
  const raw = rawV2 || rawV1 || (typeof metaPay === "string" ? metaPay : null);

  if (metaPay && typeof metaPay === "object") return metaPay;
  if (!raw || typeof raw !== "string") return null;

  const trimmed = raw.trim();
  if (trimmed.startsWith("{")) {
    try {
      return JSON.parse(trimmed);
    } catch {
      return null;
    }
  }
  try {
    const decoded = Buffer.from(trimmed, "base64").toString("utf8");
    return JSON.parse(decoded);
  } catch {
    return null;
  }
}

export function normalizePaymentPayload(paymentPayload, v2Requirements) {
  if (!paymentPayload || typeof paymentPayload !== "object") return paymentPayload;
  const version = Number(paymentPayload.x402Version || (paymentPayload.network === "base" ? 1 : 2));
  if (version === 1) return { ...paymentPayload, x402Version: 1 };
  if (paymentPayload.accepted?.amount) return paymentPayload;
  return {
    ...paymentPayload,
    x402Version: 2,
    accepted: {
      ...v2Requirements,
      ...(paymentPayload.accepted || {}),
      amount: String(paymentPayload.accepted?.amount || v2Requirements.amount),
    },
  };
}

export async function verifyAndSettleX402(
  { paymentPayload, amountAtomic, resourceUrl, description },
  deps = {}
) {
  const fetchImpl = deps.fetchImpl || fetch;
  const facilitator = deps.facilitatorUrl || FACILITATOR_URL;
  const v2Req = buildPaymentRequirements({ amountAtomic, resourceUrl, description });
  const normalizedPayload = normalizePaymentPayload(paymentPayload, v2Req);
  const version = Number(normalizedPayload?.x402Version || (normalizedPayload?.network === "base" ? 1 : 2));
  const paymentRequirements =
    version === 1
      ? {
          scheme: "exact",
          network: "base",
          maxAmountRequired: String(amountAtomic),
          resource: resourceUrl,
          description,
          mimeType: "application/json",
          payTo: PAY_TO_ADDRESS,
          maxTimeoutSeconds: 120,
          asset: BASE_USDC_ADDRESS,
          extra: { name: "USD Coin", version: "2" },
        }
      : v2Req;

  const verifyBody = {
    x402Version: version,
    paymentPayload: normalizedPayload,
    paymentRequirements,
  };

  const verifyRes = await fetchImpl(`${facilitator}/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(verifyBody),
  });
  const verifyJson = await verifyRes.json().catch(() => ({}));
  if (!verifyRes.ok || !verifyJson.isValid) {
    return {
      ok: false,
      stage: "verify",
      status: verifyRes.status,
      reason: verifyJson.invalidReason || verifyJson.error || "Payment verification failed",
    };
  }

  const settleRes = await fetchImpl(`${facilitator}/settle`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(verifyBody),
  });
  const settleJson = await settleRes.json().catch(() => ({}));
  if (!settleRes.ok || settleJson.success === false) {
    return {
      ok: false,
      stage: "settle",
      status: settleRes.status,
      reason: settleJson.errorReason || settleJson.error || "Settlement failed",
    };
  }

  return {
    ok: true,
    txHash: settleJson.transaction || settleJson.txHash || null,
    network: settleJson.network || "eip155:8453",
    payer: settleJson.payer || verifyJson.payer || null,
  };
}
