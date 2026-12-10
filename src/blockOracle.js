/**
 * Closest Block Number by Unix Timestamp Oracle (DefiLlama Coins API).
 * Resolves single or multi-timestamp historical block heights across EVM L1/L2 chains
 * with timestamp drift math and explorer deep-links.
 */

import { normalizeTimestamp } from "./batchPrices.js";
import { DEFILLAMA_BLOCK_URL } from "./config.js";

const CHAIN_CONFIG = {
  base: { label: "Base", explorer: "https://basescan.org/block/" },
  ethereum: { label: "Ethereum", explorer: "https://etherscan.io/block/" },
  arbitrum: { label: "Arbitrum", explorer: "https://arbiscan.io/block/" },
  optimism: { label: "Optimism", explorer: "https://optimistic.etherscan.io/block/" },
  polygon: { label: "Polygon", explorer: "https://polygonscan.com/block/" },
  bsc: { label: "BNB Smart Chain", explorer: "https://bscscan.com/block/" },
  avax: { label: "Avalanche", explorer: "https://snowtrace.io/block/" },
};

const CHAIN_ALIASES = {
  base: "base",
  "8453": "base",
  eth: "ethereum",
  ethereum: "ethereum",
  mainnet: "ethereum",
  "1": "ethereum",
  arb: "arbitrum",
  arbitrum: "arbitrum",
  "42161": "arbitrum",
  op: "optimism",
  optimism: "optimism",
  "10": "optimism",
  poly: "polygon",
  matic: "polygon",
  polygon: "polygon",
  "137": "polygon",
  bsc: "bsc",
  bnb: "bsc",
  "56": "bsc",
  avax: "avax",
  avalanche: "avax",
  "43114": "avax",
};

export function normalizeBlockChain(raw) {
  const key = String(raw || "base").trim().toLowerCase();
  const mapped = CHAIN_ALIASES[key];
  if (!mapped) {
    throw new Error(
      `Unsupported chain "${raw}". Allowed: ${Object.keys(CHAIN_CONFIG).join(", ")}`
    );
  }
  return mapped;
}

export function parseBlockByTimestampInput(input = {}, { maxTimestamps = 6, nowSec } = {}) {
  const chain = normalizeBlockChain(input.chain || "base");
  const fallbackNow = Number.isFinite(nowSec) ? nowSec : Math.floor(Date.now() / 1000) - 3600;

  let rawTimestamps = input.timestamps ?? input.timestamp;
  if (typeof rawTimestamps === "string") {
    rawTimestamps = rawTimestamps
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  } else if (typeof rawTimestamps === "number") {
    rawTimestamps = [rawTimestamps];
  }

  const list =
    Array.isArray(rawTimestamps) && rawTimestamps.length > 0
      ? rawTimestamps.map(normalizeTimestamp)
      : [fallbackNow];

  const deduped = [...new Set(list)];
  if (deduped.length > maxTimestamps) {
    throw new Error(`Too many timestamps (${deduped.length}); max is ${maxTimestamps}.`);
  }

  return { chain, timestamps: deduped };
}

export async function runBlockByTimestamp(input = {}, deps = {}) {
  const isSample = Boolean(input.sample);
  const { chain, timestamps } = parseBlockByTimestampInput(input, {
    maxTimestamps: isSample ? 1 : 6,
    nowSec: deps.nowSec,
  });

  const meta = CHAIN_CONFIG[chain];
  const fetchImpl = deps.fetchImpl || fetch;

  const results = await Promise.all(
    timestamps.map(async (ts) => {
      let data;
      let source = "defillama-block-live";

      if (deps.blockResponses && deps.blockResponses[`${chain}:${ts}`]) {
        data = deps.blockResponses[`${chain}:${ts}`];
        source = "injected";
      } else {
        const url = `${DEFILLAMA_BLOCK_URL}/${encodeURIComponent(chain)}/${ts}`;
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), deps.timeoutMs || 8000);
        try {
          const res = await fetchImpl(url, {
            headers: { Accept: "application/json", "User-Agent": "YieldPulse-x402/1.1" },
            signal: controller.signal,
          });
          if (!res.ok) throw new Error(`DefiLlama Block HTTP ${res.status}`);
          data = await res.json();
        } finally {
          clearTimeout(timer);
        }
      }

      const height = Number(data?.height);
      const blockTimestamp = Number(data?.timestamp);
      if (!Number.isFinite(height) || !Number.isFinite(blockTimestamp)) {
        throw new Error(`Unexpected block payload for ${chain} @ ${ts}`);
      }

      return {
        chain,
        chainLabel: meta.label,
        requestedTimestamp: ts,
        requestedIso: new Date(ts * 1000).toISOString(),
        blockHeight: height,
        blockTimestamp,
        blockIso: new Date(blockTimestamp * 1000).toISOString(),
        driftSeconds: blockTimestamp - ts,
        explorerUrl: `${meta.explorer}${height}`,
        source,
      };
    })
  );

  const primary = results[0];
  return {
    mode: isSample ? "block_by_timestamp_sample" : "block_by_timestamp",
    source: primary.source,
    timestampUtc: new Date().toISOString(),
    chain,
    chainLabel: meta.label,
    count: results.length,
    ...primary,
    results,
  };
}
