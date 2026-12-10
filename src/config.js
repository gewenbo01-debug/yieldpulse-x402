/**
 * Core configuration for YieldPulse x402.
 */

export const SERVICE_ID = "yieldpulse-x402";
export const SERVICE_NAME = "YieldPulse x402";
export const SERVICE_VERSION = "1.1.0";
export const CANONICAL_URL = "https://yieldpulse.psyverse.fun";
export const GITHUB_REPO_URL = "https://github.com/gewenbo01-debug/yieldpulse-x402";
export const GLAMA_CONNECTOR_URL = "https://glama.ai/mcp/connectors/io.github.gewenbo01-debug/yieldpulse-x402";
export const GLAMA_BADGE_URL = "https://glama.ai/mcp/connectors/io.github.gewenbo01-debug/yieldpulse-x402/badges/score.svg";
export const HUB_URL = "https://sovereign-ai.psyverse.fun";

export const PAY_TO_ADDRESS = "0x240C74A953Fc04Fe8cD713c68b53e94d9b449F8C";
export const BASE_USDC_ADDRESS = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
export const FACILITATOR_URL = process.env.X402_FACILITATOR_URL || "https://facilitator.payai.network";
export const PAYMENT_PORTAL = "https://psyverse.fun/payment";
export const PAYPAL_URL = "https://paypal.me/gewenbo888/29";
export const DEFILLAMA_POOLS_URL = "https://yields.llama.fi/pools";
export const DEFILLAMA_BATCH_HISTORICAL_URL = "https://coins.llama.fi/batchHistorical";
export const DEFILLAMA_BLOCK_URL = "https://coins.llama.fi/block";

export const LICENSE_SIGNING_SECRET =
  process.env.YIELDPULSE_LICENSE_SECRET || "yieldpulse-x402-treasury-kit-secret-2026";

export const PRICING = {
  yieldOracleAtomic: "10000", // $0.01 USDC on Base
  batchPricesAtomic: "5000", // $0.005 USDC on Base
  blockByTimestampAtomic: "5000", // $0.005 USDC on Base
  kitUsd: 29,
  kitAtomic: 29_000_000,
};

export const CHAIN_COST_PROFILES = {
  Base: { roundtripGasUsd: 0.04, bridgeUsd: 0.35, finalitySec: 4 },
  Arbitrum: { roundtripGasUsd: 0.12, bridgeUsd: 0.45, finalitySec: 5 },
  Optimism: { roundtripGasUsd: 0.08, bridgeUsd: 0.40, finalitySec: 5 },
  Polygon: { roundtripGasUsd: 0.03, bridgeUsd: 0.50, finalitySec: 8 },
  Ethereum: { roundtripGasUsd: 14.50, bridgeUsd: 9.00, finalitySec: 36 },
  Solana: { roundtripGasUsd: 0.01, bridgeUsd: 0.60, finalitySec: 2 },
};

export const EVM_PAYMENT_CHAINS = {
  base: {
    name: "Base Mainnet",
    chainId: 8453,
    rpcUrl: "https://mainnet.base.org",
    tokens: {
      USDC: { address: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", decimals: 6 },
    },
    explorer: "https://basescan.org/tx/",
  },
  arbitrum: {
    name: "Arbitrum One",
    chainId: 42161,
    rpcUrl: "https://arb1.arbitrum.io/rpc",
    tokens: {
      USDC: { address: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831", decimals: 6 },
      USDT: { address: "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9", decimals: 6 },
    },
    explorer: "https://arbiscan.io/tx/",
  },
  polygon: {
    name: "Polygon PoS",
    chainId: 137,
    rpcUrl: "https://polygon-bor-rpc.publicnode.com",
    tokens: {
      USDC: { address: "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359", decimals: 6 },
      USDT: { address: "0xc2132D05D31c914a87C6611C10748AEb04B58e8F", decimals: 6 },
    },
    explorer: "https://polygonscan.com/tx/",
  },
  ethereum: {
    name: "Ethereum Mainnet",
    chainId: 1,
    rpcUrl: "https://ethereum-rpc.publicnode.com",
    tokens: {
      USDC: { address: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", decimals: 6 },
      USDT: { address: "0xdAC17F958D2ee523a2206206994597C13D831ec7", decimals: 6 },
    },
    explorer: "https://etherscan.io/tx/",
  },
  optimism: {
    name: "Optimism",
    chainId: 10,
    rpcUrl: "https://mainnet.optimism.io",
    tokens: {
      USDC: { address: "0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85", decimals: 6 },
      USDT: { address: "0x94b008aA00579c1307B0EF2c499aD98a8ce58e58", decimals: 6 },
    },
    explorer: "https://optimistic.etherscan.io/tx/",
  },
};

export const YIELDPULSE_GUIDES = [
  {
    slug: "base-vs-arbitrum-usdc-yield",
    title: "Base vs Arbitrum USDC Yield: Real Net APY After Gas & Bridge Friction",
    description:
      "Compare live Morpho, Aave V3, and Fluid USDC lending yields on Base vs Arbitrum after round-trip gas and bridge costs.",
    keyword: "base vs arbitrum usdc yield",
    chain: "Base",
    asset: "USDC",
    faqQ: "Is Base or Arbitrum better for deploying $1,000–$25,000 in USDC yield?",
    faqA: "Both Base and Arbitrum keep round-trip lending gas under $0.15, making them vastly superior to Ethereum mainnet for deposits under $25,000. Which wins on net APY shifts weekly based on Morpho vault utilization and Aave borrow demand.",
    bodyParagraphs: [
      "Comparing headline APYs without factoring in deposit/withdraw gas and cross-chain bridge fees causes small treasuries to over-rotate and burn yield in friction.",
      "YieldPulse x402 pulls live pool telemetry and calculates your exact Net APY and break-even deposit threshold across Base, Arbitrum, Optimism, Polygon, and Ethereum.",
    ],
  },
  {
    slug: "morpho-vs-aave-v3-base-usdc",
    title: "Morpho Vaults vs Aave V3 on Base: Risk-Adjusted USDC Yield Breakdown",
    description:
      "Evaluate Steakhouse/Gauntlet Morpho curated USDC vaults against Aave V3 core liquidity on Base mainnet.",
    keyword: "morpho vs aave v3 base usdc",
    chain: "Base",
    asset: "USDC",
    faqQ: "Why do Morpho USDC vaults often pay 0.5%–2% higher base APY than Aave V3?",
    faqA: "Morpho isolated markets match lenders and borrowers with higher capital efficiency and curated collateral caps, while Aave V3 spreads risk across a deeper shared multi-asset pool.",
    bodyParagraphs: [
      "Higher yield always encodes a specific trade-off: curator concentration, collateral quality, or token incentive decay.",
      "Use YieldPulse's Risk Grade (A–F) and Reward-Share filter to distinguish durable organic borrow demand from temporary emission spikes.",
    ],
  },
  {
    slug: "ethereum-vs-l2-stablecoin-gas-breakeven",
    title: "Ethereum Mainnet vs L2 Stablecoin Yield: Exact Gas Break-Even Math",
    description:
      "Calculate the minimum USDC/USDT deposit required so Ethereum L1 yield beats Base or Arbitrum after $14.50+ round-trip gas.",
    keyword: "ethereum vs l2 stablecoin yield gas breakeven",
    chain: "Ethereum",
    asset: "USDC",
    faqQ: "When does Ethereum mainnet USDC yield lose money compared to Base?",
    faqA: "On a 30-day horizon, a $1,000 USDC deposit earning 6% APY generates only ~$4.93 gross—meaning a $14.50 Ethereum mainnet approve+deposit+withdraw cycle puts you at a net loss, whereas Base costs ~$0.04.",
    bodyParagraphs: [
      "Headline APY calculators ignore L1 gas drag. On deposits under $10,000 held for 30–60 days, Base and Arbitrum consistently outperform higher-APY Ethereum pools on net dollar return.",
      "Run /api/yields?chain=Ethereum&asset=USDC&capital=1000&days=30 to see exact gas-adjusted net APY before signing a transaction.",
    ],
  },
  {
    slug: "real-yield-vs-token-emission-apy",
    title: "Real Base Yield vs Token Emission Traps: Avoiding Fake 35% DeFi APYs",
    description:
      "How to spot farm-token emission dependency, thin TVL exit risk, and 7-day APY decay before parking treasury capital.",
    keyword: "real yield vs token emission apy",
    chain: "All",
    asset: "USDC",
    faqQ: "How much of a pool's APY should come from organic base yield vs reward tokens?",
    faqA: "Conservative treasuries prefer pools where at least 70% of APY comes from organic base borrow/trading fees rather than volatile reward emissions that dump when liquidity enters.",
    bodyParagraphs: [
      "Headline 30%–50% APYs frequently collapse within 72 hours or pay out in illiquid governance tokens.",
      "YieldPulse flags HIGH_REWARD_DEPENDENCY whenever apyReward exceeds 45% of total APY and penalizes low-TVL pools with thin exit depth.",
    ],
  },
  {
    slug: "autonomous-ai-agent-treasury-rebalance",
    title: "Wiring an Autonomous AI Agent Treasury to Live x402 Yield Oracles",
    description:
      "Automate daily USDC idle-cash sweeps on Base & Arbitrum using Streamable HTTP MCP, x402 micro-payments, and deterministic policy gates.",
    keyword: "ai agent treasury yield rebalance x402",
    chain: "Base",
    asset: "USDC",
    faqQ: "How do autonomous AI agents prevent thrashing when rebalancing stablecoin yields?",
    faqA: "Enforce a minimum net-APY spread threshold (e.g., +1.2% annualized after gas and bridge cost) and a minimum 14-day payback window before rotating capital.",
    bodyParagraphs: [
      "An autonomous agent holding Base USDC shouldn't guess stale rates from model weights or over-rebalance on noisy 0.2% spreads.",
      "Connect YieldPulse's /mcp server or grab the $29 Autonomous Treasury & Yield Bot Kit for deterministic cron monitors, ERC-4626 readers, and rebalance policy configs.",
    ],
  },
];

export const FALLBACK_POOLS = [
  {
    pool: "fallback-morpho-base-steakusdc",
    chain: "Base",
    project: "morpho-blue",
    symbol: "STEAKUSDC",
    tvlUsd: 115900000,
    apy: 5.42,
    apyBase: 5.42,
    apyReward: 0,
    apyPct7D: 0.18,
    stablecoin: true,
    ilRisk: "no",
    exposure: "single",
    sigma: 0.012,
  },
  {
    pool: "fallback-morpho-base-gtusdcp",
    chain: "Base",
    project: "morpho-blue",
    symbol: "GTUSDCP",
    tvlUsd: 297300000,
    apy: 5.81,
    apyBase: 5.81,
    apyReward: 0,
    apyPct7D: 0.24,
    stablecoin: true,
    ilRisk: "no",
    exposure: "single",
    sigma: 0.015,
  },
  {
    pool: "fallback-aave-v3-base-usdc",
    chain: "Base",
    project: "aave-v3",
    symbol: "USDC",
    tvlUsd: 245000000,
    apy: 4.86,
    apyBase: 4.86,
    apyReward: 0,
    apyPct7D: 0.09,
    stablecoin: true,
    ilRisk: "no",
    exposure: "single",
    sigma: 0.008,
  },
  {
    pool: "fallback-fluid-base-usdc",
    chain: "Base",
    project: "fluid-lending",
    symbol: "USDC",
    tvlUsd: 42000000,
    apy: 7.45,
    apyBase: 5.95,
    apyReward: 1.50,
    apyPct7D: 0.65,
    stablecoin: true,
    ilRisk: "no",
    exposure: "single",
    sigma: 0.025,
  },
  {
    pool: "fallback-aave-v3-arb-usdc",
    chain: "Arbitrum",
    project: "aave-v3",
    symbol: "USDC",
    tvlUsd: 318000000,
    apy: 5.12,
    apyBase: 5.12,
    apyReward: 0,
    apyPct7D: 0.14,
    stablecoin: true,
    ilRisk: "no",
    exposure: "single",
    sigma: 0.010,
  },
  {
    pool: "fallback-morpho-arb-usdc",
    chain: "Arbitrum",
    project: "morpho-blue",
    symbol: "USDC",
    tvlUsd: 68500000,
    apy: 6.38,
    apyBase: 5.58,
    apyReward: 0.80,
    apyPct7D: 0.32,
    stablecoin: true,
    ilRisk: "no",
    exposure: "single",
    sigma: 0.018,
  },
  {
    pool: "fallback-aave-v3-eth-usdc",
    chain: "Ethereum",
    project: "aave-v3",
    symbol: "USDC",
    tvlUsd: 1850000000,
    apy: 5.34,
    apyBase: 5.34,
    apyReward: 0,
    apyPct7D: 0.11,
    stablecoin: true,
    ilRisk: "no",
    exposure: "single",
    sigma: 0.009,
  },
  {
    pool: "fallback-sky-eth-susds",
    chain: "Ethereum",
    project: "sky-lending",
    symbol: "SUSDS",
    tvlUsd: 920000000,
    apy: 6.25,
    apyBase: 6.25,
    apyReward: 0,
    apyPct7D: 0.05,
    stablecoin: true,
    ilRisk: "no",
    exposure: "single",
    sigma: 0.004,
  },
  {
    pool: "fallback-aave-v3-poly-usdc",
    chain: "Polygon",
    project: "aave-v3",
    symbol: "USDC",
    tvlUsd: 54000000,
    apy: 4.45,
    apyBase: 4.45,
    apyReward: 0,
    apyPct7D: 0.08,
    stablecoin: true,
    ilRisk: "no",
    exposure: "single",
    sigma: 0.011,
  },
  {
    pool: "fallback-aave-v3-op-usdc",
    chain: "Optimism",
    project: "aave-v3",
    symbol: "USDC",
    tvlUsd: 78000000,
    apy: 4.72,
    apyBase: 4.72,
    apyReward: 0,
    apyPct7D: 0.12,
    stablecoin: true,
    ilRisk: "no",
    exposure: "single",
    sigma: 0.010,
  },
  {
    pool: "fallback-kamino-sol-usdc",
    chain: "Solana",
    project: "kamino-lend",
    symbol: "USDC",
    tvlUsd: 210000000,
    apy: 7.92,
    apyBase: 7.12,
    apyReward: 0.80,
    apyPct7D: 0.45,
    stablecoin: true,
    ilRisk: "no",
    exposure: "single",
    sigma: 0.022,
  },
  {
    pool: "fallback-trap-high-emission-usdc",
    chain: "Base",
    project: "degen-farm-example",
    symbol: "USDC-ALT",
    tvlUsd: 420000,
    apy: 38.4,
    apyBase: 2.1,
    apyReward: 36.3,
    apyPct7D: -14.2,
    stablecoin: true,
    ilRisk: "yes",
    exposure: "multi",
    sigma: 0.42,
  },
];
