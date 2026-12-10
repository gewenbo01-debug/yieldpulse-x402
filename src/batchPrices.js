/**
 * Batch Historical Token Prices & Backtest Volatility Oracle (DefiLlama Coins API).
 * Accepts multi-coin IDs or common ticker aliases across timestamps and computes
 * return %, max drawdown %, range spread, period volatility, and basket summary.
 */

import { DEFILLAMA_BATCH_HISTORICAL_URL } from "./config.js";

const COIN_ALIASES = {
  BTC: "coingecko:bitcoin",
  WBTC: "coingecko:wrapped-bitcoin",
  ETH: "coingecko:ethereum",
  WETH: "coingecko:weth",
  SOL: "coingecko:solana",
  USDC: "coingecko:usd-coin",
  "BASE:USDC": "base:0x833589fcd6edb6e08f4c7c32d4f71b54bda02913",
  USDT: "coingecko:tether",
  ARB: "coingecko:arbitrum",
  OP: "coingecko:optimism",
  AAVE: "coingecko:aave",
  LINK: "coingecko:chainlink",
  UNI: "coingecko:uniswap",
  PENDLE: "coingecko:pendle",
  HYPE: "coingecko:hyperliquid",
};

const VALID_SEARCH_WIDTHS = new Set(["1h", "2h", "4h", "6h", "12h", "24h"]);

export function normalizeCoinId(raw) {
  const s = String(raw || "").trim();
  if (!s) throw new Error("Empty coin identifier");
  const upper = s.toUpperCase();
  if (COIN_ALIASES[upper]) return COIN_ALIASES[upper];
  if (!/^[a-zA-Z0-9_-]+:[a-zA-Z0-9._-]+$/.test(s)) {
    throw new Error(`Invalid coin ID "${s}". Use format chain:address (e.g. base:0x8335...) or coingecko:bitcoin or ticker (BTC, ETH, SOL).`);
  }
  return s;
}

export function normalizeTimestamp(raw) {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    const sec = raw > 1e12 ? Math.floor(raw / 1000) : Math.floor(raw);
    if (sec < 1_400_000_000 || sec > 2_200_000_000) {
      throw new Error(`Timestamp out of range: ${raw}`);
    }
    return sec;
  }
  const s = String(raw || "").trim();
  if (!s) throw new Error("Empty timestamp");
  if (/^\d+$/.test(s)) {
    return normalizeTimestamp(Number(s));
  }
  const parsed = Date.parse(s);
  if (!Number.isFinite(parsed)) {
    throw new Error(`Invalid timestamp "${s}". Provide Unix seconds or ISO date.`);
  }
  return normalizeTimestamp(Math.floor(parsed / 1000));
}

export function defaultTimestamps(nowSec = Math.floor(Date.now() / 1000)) {
  const aligned = nowSec - (nowSec % 3600);
  return [
    aligned - 7 * 86400,
    aligned - 3 * 86400,
    aligned - 1 * 86400,
    aligned,
  ];
}

export function parseBatchPriceInput(input = {}, { maxCoins = 10, maxTimestamps = 24, nowSec } = {}) {
  const searchWidth = String(input.searchWidth || "6h").trim();
  if (!VALID_SEARCH_WIDTHS.has(searchWidth)) {
    throw new Error(`Unsupported searchWidth "${searchWidth}". Allowed: ${[...VALID_SEARCH_WIDTHS].join(", ")}`);
  }

  let rawTimestamps = input.timestamps;
  if (typeof rawTimestamps === "string") {
    rawTimestamps = rawTimestamps.split(",").map((x) => x.trim()).filter(Boolean);
  }
  const baseTimestamps =
    Array.isArray(rawTimestamps) && rawTimestamps.length > 0
      ? rawTimestamps.map(normalizeTimestamp)
      : defaultTimestamps(nowSec);

  if (baseTimestamps.length > maxTimestamps) {
    throw new Error(`Too many timestamps (${baseTimestamps.length}); max is ${maxTimestamps}.`);
  }

  const coinsMap = {};
  const rawCoins = input.coins;

  if (rawCoins && typeof rawCoins === "object" && !Array.isArray(rawCoins)) {
    const entries = Object.entries(rawCoins);
    if (entries.length === 0) throw new Error("coins map cannot be empty");
    if (entries.length > maxCoins) throw new Error(`Too many coins (${entries.length}); max is ${maxCoins}.`);
    for (const [k, tsList] of entries) {
      const coinId = normalizeCoinId(k);
      const list = Array.isArray(tsList) && tsList.length > 0 ? tsList.map(normalizeTimestamp) : baseTimestamps;
      if (list.length > maxTimestamps) throw new Error(`Too many timestamps for ${coinId}; max is ${maxTimestamps}.`);
      coinsMap[coinId] = [...new Set(list)].sort((a, b) => a - b);
    }
  } else {
    let list;
    if (Array.isArray(rawCoins)) {
      list = rawCoins;
    } else if (typeof rawCoins === "string" && rawCoins.trim()) {
      const trimmed = rawCoins.trim();
      if (trimmed.startsWith("{")) {
        let parsed;
        try {
          parsed = JSON.parse(trimmed);
        } catch {
          throw new Error("Invalid JSON in coins parameter");
        }
        return parseBatchPriceInput({ ...input, coins: parsed }, { maxCoins, maxTimestamps, nowSec });
      }
      list = trimmed.split(",").map((x) => x.trim()).filter(Boolean);
    } else {
      list = ["coingecko:bitcoin", "coingecko:ethereum", "base:0x833589fcd6edb6e08f4c7c32d4f71b54bda02913"];
    }
    if (list.length === 0) throw new Error("At least 1 coin is required");
    if (list.length > maxCoins) throw new Error(`Too many coins (${list.length}); max is ${maxCoins}.`);
    const dedupTs = [...new Set(baseTimestamps)].sort((a, b) => a - b);
    for (const item of list) {
      const coinId = normalizeCoinId(item);
      coinsMap[coinId] = dedupTs;
    }
  }

  return { coinsMap, searchWidth };
}

export function analyzePriceSeries(prices = []) {
  const sorted = [...prices]
    .filter((p) => Number.isFinite(Number(p?.price)) && Number(p.price) > 0)
    .map((p) => ({
      timestamp: Number(p.timestamp),
      iso: new Date(Number(p.timestamp) * 1000).toISOString(),
      priceUsd: Number(Number(p.price).toFixed(6)),
      confidence: Number(Number(p.confidence ?? 0).toFixed(3)),
    }))
    .sort((a, b) => a.timestamp - b.timestamp);

  if (sorted.length === 0) {
    return {
      points: [],
      pointCount: 0,
      startPriceUsd: null,
      endPriceUsd: null,
      returnPct: null,
      minPriceUsd: null,
      maxPriceUsd: null,
      rangeSpreadPct: null,
      maxDrawdownPct: null,
      periodVolatilityPct: null,
    };
  }

  const startPrice = sorted[0].priceUsd;
  const endPrice = sorted[sorted.length - 1].priceUsd;
  const minPrice = Math.min(...sorted.map((p) => p.priceUsd));
  const maxPrice = Math.max(...sorted.map((p) => p.priceUsd));

  let peak = sorted[0].priceUsd;
  let maxDrawdown = 0;
  const stepReturns = [];
  for (let i = 0; i < sorted.length; i += 1) {
    const px = sorted[i].priceUsd;
    if (px > peak) peak = px;
    const dd = peak > 0 ? ((peak - px) / peak) * 100 : 0;
    if (dd > maxDrawdown) maxDrawdown = dd;
    if (i > 0 && sorted[i - 1].priceUsd > 0) {
      stepReturns.push((px - sorted[i - 1].priceUsd) / sorted[i - 1].priceUsd);
    }
  }

  let periodVolPct = 0;
  if (stepReturns.length >= 2) {
    const mean = stepReturns.reduce((s, r) => s + r, 0) / stepReturns.length;
    const variance = stepReturns.reduce((s, r) => s + (r - mean) ** 2, 0) / stepReturns.length;
    periodVolPct = Math.sqrt(variance) * 100;
  }

  return {
    points: sorted,
    pointCount: sorted.length,
    startPriceUsd: startPrice,
    endPriceUsd: endPrice,
    returnPct: startPrice > 0 ? Number((((endPrice - startPrice) / startPrice) * 100).toFixed(4)) : null,
    minPriceUsd: minPrice,
    maxPriceUsd: maxPrice,
    rangeSpreadPct: minPrice > 0 ? Number((((maxPrice - minPrice) / minPrice) * 100).toFixed(4)) : null,
    maxDrawdownPct: Number(maxDrawdown.toFixed(4)),
    periodVolatilityPct: Number(periodVolPct.toFixed(4)),
  };
}

export async function runBatchHistoricalPrices(input = {}, deps = {}) {
  const isSample = Boolean(input.sample);
  const { coinsMap, searchWidth } = parseBatchPriceInput(input, {
    maxCoins: isSample ? 3 : 10,
    maxTimestamps: isSample ? 4 : 24,
    nowSec: deps.nowSec,
  });

  let rawCoinsData;
  let source = "defillama-coins-live";

  if (deps.batchResponse && typeof deps.batchResponse === "object") {
    rawCoinsData = deps.batchResponse.coins || {};
    source = "injected";
  } else {
    const fetchImpl = deps.fetchImpl || fetch;
    const url = `${DEFILLAMA_BATCH_HISTORICAL_URL}?coins=${encodeURIComponent(JSON.stringify(coinsMap))}&searchWidth=${encodeURIComponent(searchWidth)}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), deps.timeoutMs || 8000);
    try {
      const res = await fetchImpl(url, {
        headers: { Accept: "application/json", "User-Agent": "YieldPulse-x402/1.0" },
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`DefiLlama Coins HTTP ${res.status}`);
      const json = await res.json();
      rawCoinsData = json?.coins || {};
    } finally {
      clearTimeout(timer);
    }
  }

  const series = {};
  const returnsList = [];
  let totalDataPoints = 0;

  for (const coinId of Object.keys(coinsMap)) {
    const entry = rawCoinsData[coinId] || {};
    const stats = analyzePriceSeries(entry.prices || []);
    totalDataPoints += stats.pointCount;
    series[coinId] = {
      symbol: entry.symbol || coinId.split(":").pop(),
      ...stats,
    };
    if (stats.returnPct !== null) {
      returnsList.push({ coinId, symbol: series[coinId].symbol, returnPct: stats.returnPct });
    }
  }

  returnsList.sort((a, b) => b.returnPct - a.returnPct);
  const equalWeightReturnPct =
    returnsList.length > 0
      ? Number((returnsList.reduce((s, r) => s + r.returnPct, 0) / returnsList.length).toFixed(4))
      : null;

  return {
    mode: isSample ? "batch_prices_sample" : "batch_historical_prices",
    source,
    timestampUtc: new Date().toISOString(),
    searchWidth,
    coinCount: Object.keys(series).length,
    totalDataPoints,
    basketSummary: {
      equalWeightReturnPct,
      bestPerformer: returnsList[0] || null,
      worstPerformer: returnsList[returnsList.length - 1] || null,
    },
    series,
  };
}
