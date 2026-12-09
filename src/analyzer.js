/**
 * Live Multi-Chain DeFi & Stablecoin Net-APY Analyzer + Treasury Oracle.
 * Pulls live DefiLlama pools telemetry (with compact 5-min TTL cache & calibrated fallback)
 * and computes gas-adjusted net APY, reward-dependency flags, and 3-tier allocation plans.
 */

import { CHAIN_COST_PROFILES, DEFILLAMA_POOLS_URL, FALLBACK_POOLS } from "./config.js";

const CACHE_TTL_MS = 5 * 60 * 1000;
let cachedPools = null;
let cachedAt = 0;
let cachedSource = "fallback";

function slimPool(p) {
  return {
    pool: p.pool || `${p.chain}-${p.project}-${p.symbol}`,
    chain: String(p.chain || "Unknown"),
    project: String(p.project || "unknown"),
    symbol: String(p.symbol || "").toUpperCase(),
    tvlUsd: Number(p.tvlUsd || 0),
    apy: Number(p.apy || 0),
    apyBase: Number(p.apyBase ?? p.apy ?? 0),
    apyReward: Number(p.apyReward || 0),
    apyPct7D: Number(p.apyPct7D || 0),
    stablecoin: Boolean(p.stablecoin),
    ilRisk: String(p.ilRisk || "no").toLowerCase(),
    exposure: String(p.exposure || "single").toLowerCase(),
    sigma: Number(p.sigma || 0),
  };
}

export async function loadLivePools(deps = {}) {
  if (Array.isArray(deps.pools)) {
    return { source: "injected", pools: deps.pools.map(slimPool) };
  }

  const now = Date.now();
  if (cachedPools && now - cachedAt < CACHE_TTL_MS && !deps.bypassCache) {
    return { source: cachedSource, pools: cachedPools };
  }

  const fetchImpl = deps.fetchImpl || fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), deps.timeoutMs || 7000);
  try {
    const res = await fetchImpl(DEFILLAMA_POOLS_URL, {
      headers: { Accept: "application/json", "User-Agent": "YieldPulse-x402/1.0" },
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    const rawList = Array.isArray(json?.data) ? json.data : [];
    const slimmed = rawList
      .filter((p) => Number(p.tvlUsd || 0) >= 100_000 && Number(p.apy || 0) >= 0.1 && Number(p.apy || 0) <= 500)
      .map(slimPool);
    if (slimmed.length > 0) {
      cachedPools = slimmed;
      cachedAt = now;
      cachedSource = "defillama-live";
      return { source: cachedSource, pools: cachedPools };
    }
  } catch {
    // Graceful fallback below
  } finally {
    clearTimeout(timer);
  }

  return { source: "calibrated-fallback", pools: FALLBACK_POOLS.map(slimPool) };
}

export function scorePool(pool, { capitalUsd = 5000, days = 30, includeBridge = false } = {}) {
  const costProfile = CHAIN_COST_PROFILES[pool.chain] || { roundtripGasUsd: 0.5, bridgeUsd: 0.5, finalitySec: 15 };
  const gasUsd = costProfile.roundtripGasUsd;
  const bridgeUsd = includeBridge ? costProfile.bridgeUsd : 0;
  const frictionUsd = Number((gasUsd + bridgeUsd).toFixed(4));

  const grossReturnUsd = capitalUsd * (pool.apy / 100) * (days / 365);
  const netReturnUsd = grossReturnUsd - frictionUsd;
  const netApyPct = capitalUsd > 0 && days > 0 ? (netReturnUsd / capitalUsd) * (365 / days) * 100 : 0;
  const minCapitalToBeatGas =
    pool.apy > 0 && days > 0 ? Math.ceil(frictionUsd / ((pool.apy / 100) * (days / 365))) : null;

  const rewardSharePct = pool.apy > 0 ? Math.min(100, Math.max(0, (pool.apyReward / pool.apy) * 100)) : 0;

  let riskScore = 100;
  const flags = [];

  if (pool.tvlUsd < 1_000_000) {
    riskScore -= 28;
    flags.push("LOW_TVL_EXIT_RISK");
  } else if (pool.tvlUsd < 10_000_000) {
    riskScore -= 10;
    flags.push("MODERATE_TVL");
  }

  if (rewardSharePct >= 70) {
    riskScore -= 30;
    flags.push("HIGH_REWARD_DEPENDENCY");
  } else if (rewardSharePct >= 40) {
    riskScore -= 14;
    flags.push("MODERATE_REWARD_DEPENDENCY");
  }

  if (pool.ilRisk === "yes" || pool.exposure === "multi") {
    riskScore -= 18;
    flags.push("IL_EXPOSURE");
  }

  if (pool.apy > 22) {
    riskScore -= 20;
    flags.push("OUTLIER_APY_DECAY_RISK");
  }

  if (pool.sigma > 0.15) {
    riskScore -= 12;
    flags.push("HIGH_APY_VOLATILITY");
  }

  if (netReturnUsd <= 0) {
    riskScore -= 22;
    flags.push("GAS_EATS_YIELD");
  }

  riskScore = Math.max(0, Math.min(100, Math.round(riskScore)));
  const grade =
    riskScore >= 85 ? "A" : riskScore >= 70 ? "B" : riskScore >= 55 ? "C" : riskScore >= 40 ? "D" : "F";

  return {
    poolId: pool.pool,
    chain: pool.chain,
    project: pool.project,
    symbol: pool.symbol,
    tvlUsd: Math.round(pool.tvlUsd),
    stablecoin: pool.stablecoin,
    ilRisk: pool.ilRisk,
    headlineApyPct: Number(pool.apy.toFixed(2)),
    baseApyPct: Number(pool.apyBase.toFixed(2)),
    rewardApyPct: Number(pool.apyReward.toFixed(2)),
    rewardSharePct: Number(rewardSharePct.toFixed(1)),
    apyPct7D: Number(pool.apyPct7D.toFixed(2)),
    estimatedGasRoundtripUsd: gasUsd,
    estimatedBridgeUsd: bridgeUsd,
    totalFrictionUsd: frictionUsd,
    grossReturnUsd: Number(grossReturnUsd.toFixed(2)),
    netReturnUsd: Number(netReturnUsd.toFixed(2)),
    netApyPct: Number(netApyPct.toFixed(2)),
    minCapitalToBeatGasUsd: minCapitalToBeatGas,
    riskScore,
    grade,
    flags,
  };
}

export function validateQueryParams({ chain = "Base", asset = "USDC", capital = 5000, days = 30, minTvl = 1000000 }) {
  const capNum = Number(capital);
  const daysNum = Number(days);
  const minTvlNum = Number(minTvl);

  if (!Number.isFinite(capNum) || capNum <= 0 || capNum > 1e9) {
    throw new Error("capital must be a positive number between 1 and 1,000,000,000");
  }
  if (!Number.isFinite(daysNum) || daysNum < 1 || daysNum > 3650) {
    throw new Error("days must be between 1 and 3650");
  }
  if (!Number.isFinite(minTvlNum) || minTvlNum < 0) {
    throw new Error("minTvl must be >= 0");
  }

  return {
    chain: String(chain || "Base").trim(),
    asset: String(asset || "USDC").trim().toUpperCase(),
    capitalUsd: capNum,
    days: daysNum,
    minTvlUsd: minTvlNum,
  };
}

export async function runYieldAnalysis(params = {}, deps = {}) {
  const validated = validateQueryParams(params);
  const limit = Math.max(1, Math.min(25, Number(params.limit || 10)));
  const includeBridge = Boolean(params.includeBridge);
  const includeLp = Boolean(params.includeLp);
  const deep = Boolean(params.deep);

  const { source, pools } = await loadLivePools(deps);
  const chainLower = validated.chain.toLowerCase();
  const assetUpper = validated.asset;
  const isStableAsset = ["USDC", "USDT", "DAI", "USDE", "SUSDS", "PYUSD"].includes(assetUpper);

  const matches = pools.filter((p) => {
    const chainOk = chainLower === "all" || p.chain.toLowerCase() === chainLower;
    const assetOk = assetUpper === "ALL" || p.symbol.includes(assetUpper);
    const tvlOk = p.tvlUsd >= validated.minTvlUsd;
    const lpOk = includeLp || !isStableAsset || (p.ilRisk !== "yes" && p.exposure !== "multi");
    return chainOk && assetOk && tvlOk && lpOk;
  });

  const tierRank = (g) => (g === "A" ? 4 : g === "B" ? 3 : g === "C" ? 2 : g === "D" ? 1 : 0);
  const scored = matches
    .map((p) => scorePool(p, { capitalUsd: validated.capitalUsd, days: validated.days, includeBridge }))
    .sort((a, b) => {
      const safeA = a.grade === "A" || a.grade === "B" ? 1 : 0;
      const safeB = b.grade === "A" || b.grade === "B" ? 1 : 0;
      if (safeA !== safeB) return safeB - safeA;
      if (tierRank(a.grade) !== tierRank(b.grade) && (a.grade === "D" || a.grade === "F" || b.grade === "D" || b.grade === "F")) {
        return tierRank(b.grade) - tierRank(a.grade);
      }
      return b.netApyPct - a.netApyPct;
    });

  const topPools = scored.slice(0, limit);
  const bestPool = topPools[0] || null;
  const trapCount = pools.filter((p) => {
    const chainOk = chainLower === "all" || p.chain.toLowerCase() === chainLower;
    const assetOk = assetUpper === "ALL" || p.symbol.includes(assetUpper);
    if (!chainOk || !assetOk) return false;
    const s = scorePool(p, { capitalUsd: validated.capitalUsd, days: validated.days, includeBridge });
    return s.flags.includes("HIGH_REWARD_DEPENDENCY") || s.flags.includes("GAS_EATS_YIELD") || s.flags.includes("OUTLIER_APY_DECAY_RISK");
  }).length;

  const baseResult = {
    mode: deep ? "yield_oracle" : "yield_scan",
    dataSource: source,
    totalUniversePools: pools.length,
    matchedPools: scored.length,
    query: {
      chain: validated.chain,
      asset: validated.asset,
      capitalUsd: validated.capitalUsd,
      days: validated.days,
      minTvlUsd: validated.minTvlUsd,
      includeBridge,
    },
    summary: {
      bestProject: bestPool?.project || null,
      bestSymbol: bestPool?.symbol || null,
      bestGrade: bestPool?.grade || "N/A",
      bestRiskScore: bestPool?.riskScore ?? 0,
      bestHeadlineApyPct: bestPool?.headlineApyPct ?? 0,
      bestNetApyPct: bestPool?.netApyPct ?? 0,
      bestNetReturnUsd: bestPool?.netReturnUsd ?? 0,
      trapPoolsFlagged: trapCount,
    },
    topPools,
  };

  if (!deep) return baseResult;

  // Cross-chain net-yield matrix for the requested asset + capital + days
  const compareChains = ["Base", "Arbitrum", "Optimism", "Polygon", "Ethereum", "Solana"];
  const crossChainMatrix = compareChains
    .map((ch) => {
      const chainPools = pools
        .filter((p) => {
          const lpOk = includeLp || !isStableAsset || (p.ilRisk !== "yes" && p.exposure !== "multi");
          return p.chain.toLowerCase() === ch.toLowerCase() && (assetUpper === "ALL" || p.symbol.includes(assetUpper)) && p.tvlUsd >= validated.minTvlUsd && lpOk;
        })
        .map((p) => scorePool(p, { capitalUsd: validated.capitalUsd, days: validated.days, includeBridge }))
        .sort((a, b) => {
          const safeA = a.grade === "A" || a.grade === "B" ? 1 : 0;
          const safeB = b.grade === "A" || b.grade === "B" ? 1 : 0;
          if (safeA !== safeB) return safeB - safeA;
          return b.netApyPct - a.netApyPct;
        });
      const top = chainPools[0];
      if (!top) return null;
      return {
        chain: ch,
        topProject: top.project,
        symbol: top.symbol,
        grade: top.grade,
        headlineApyPct: top.headlineApyPct,
        netApyPct: top.netApyPct,
        netReturnUsd: top.netReturnUsd,
        frictionUsd: top.totalFrictionUsd,
        minCapitalToBeatGasUsd: top.minCapitalToBeatGasUsd,
      };
    })
    .filter(Boolean)
    .sort((a, b) => b.netReturnUsd - a.netReturnUsd);

  const safePools = scored.filter((p) => p.grade === "A" || p.grade === "B");
  const corePool = safePools[0] || topPools[0];
  const satPool = scored[1] || corePool;
  const reservePool = [...safePools].sort((a, b) => b.tvlUsd - a.tvlUsd)[0] || corePool;

  const allocationPlan = corePool
    ? [
        {
          tier: "Core Real Yield (60%)",
          allocationUsd: Number((validated.capitalUsd * 0.6).toFixed(2)),
          chain: corePool.chain,
          project: corePool.project,
          symbol: corePool.symbol,
          grade: corePool.grade,
          netApyPct: corePool.netApyPct,
        },
        {
          tier: "Satellite Yield Booster (30%)",
          allocationUsd: Number((validated.capitalUsd * 0.3).toFixed(2)),
          chain: satPool.chain,
          project: satPool.project,
          symbol: satPool.symbol,
          grade: satPool.grade,
          netApyPct: satPool.netApyPct,
        },
        {
          tier: "Deep-TVL Liquid Reserve (10%)",
          allocationUsd: Number((validated.capitalUsd * 0.1).toFixed(2)),
          chain: reservePool.chain,
          project: reservePool.project,
          symbol: reservePool.symbol,
          grade: reservePool.grade,
          netApyPct: reservePool.netApyPct,
        },
      ]
    : [];

  return {
    ...baseResult,
    crossChainMatrix,
    allocationPlan,
    rebalanceTriggers: {
      minNetSpreadToRotatePct: 1.2,
      maxPaybackHorizonDays: 21,
      minPoolTvlUsd: validated.minTvlUsd,
      maxRewardSharePct: 45,
      rule: "Only rotate treasury capital if target net APY exceeds current net APY by >=1.20% AND gas+bridge payback <=21 days.",
    },
  };
}
