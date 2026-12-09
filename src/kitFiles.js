/**
 * Production templates included in the $29 Autonomous Treasury & Yield Bot Kit ZIP.
 */

export function buildKitFiles() {
  return [
    {
      name: "README.md",
      content: `# YieldPulse Autonomous Treasury & Yield Bot Kit (v1.0)

Zero-dependency Node.js toolkit for monitoring live multi-chain USDC/USDT yields, reading on-chain ERC-4626 vault share prices, and enforcing gas-adjusted rebalance policies.

## Included Modules
1. \`src/yield-monitor.mjs\` — Live YieldPulse/DefiLlama pool fetcher with reward-trap & TVL filters
2. \`src/rebalance-planner.mjs\` — Net-APY-after-gas & minimum-payback-days rebalance gate
3. \`src/erc4626-reader.mjs\` — Zero-dep Base/Arbitrum JSON-RPC \`convertToAssets\` vault reader
4. \`src/x402-oracle-client.mjs\` — x402 HTTP 402 pre-flight & agent integration client
5. \`config/treasury-policy.json\` — Production risk limits (max reward share, min TVL, core/satellite split)
6. \`scripts/cron-alert.sh\` — Zero-token cron pre-flight runner for autonomous treasury checks
`,
    },
    {
      name: "src/yield-monitor.mjs",
      content: `/**
 * Live Multi-Chain Stablecoin Yield Monitor
 */
export async function fetchTopYields({ chain = "Base", asset = "USDC", capital = 10000, days = 30 } = {}) {
  const url = \`https://yieldpulse.psyverse.fun/api/yields?chain=\${encodeURIComponent(chain)}&asset=\${encodeURIComponent(asset)}&capital=\${capital}&days=\${days}\`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(\`YieldPulse error: \${res.status}\`);
  return res.json();
}

if (import.meta.url === \`file://\${process.argv[1]}\`) {
  fetchTopYields().then((d) => console.log(JSON.stringify(d.topPools?.slice(0, 5), null, 2)));
}
`,
    },
    {
      name: "src/rebalance-planner.mjs",
      content: `/**
 * Deterministic Anti-Thrashing Treasury Rebalance Gate
 */
export function shouldRebalance({
  currentApyPct,
  targetApyPct,
  capitalUsd,
  gasUsd = 0.04,
  bridgeUsd = 0.35,
  minSpreadPct = 1.2,
  maxPaybackDays = 21,
}) {
  const spreadPct = Number(targetApyPct) - Number(currentApyPct);
  const totalCostUsd = Number(gasUsd) + Number(bridgeUsd);
  const annualGainUsd = (Number(capitalUsd) * spreadPct) / 100;
  const dailyGainUsd = annualGainUsd / 365;
  const paybackDays = dailyGainUsd > 0 ? totalCostUsd / dailyGainUsd : Infinity;
  const approved = spreadPct >= minSpreadPct && paybackDays <= maxPaybackDays;

  return {
    approved,
    spreadPct: Number(spreadPct.toFixed(2)),
    totalCostUsd: Number(totalCostUsd.toFixed(2)),
    paybackDays: Number.isFinite(paybackDays) ? Number(paybackDays.toFixed(1)) : null,
    reason: approved
      ? "Spread clears gas+bridge payback gate"
      : spreadPct < minSpreadPct
        ? "Spread below minimum threshold"
        : "Payback horizon exceeds policy limit",
  };
}
`,
    },
    {
      name: "src/erc4626-reader.mjs",
      content: `/**
 * Zero-dependency ERC-4626 Vault Share Price Reader (Morpho / MetaMorpho / Yearn / Fluid)
 * Selector: convertToAssets(uint256) = 0x07a2d13a
 */
export async function readVaultShareValue({
  rpcUrl = "https://mainnet.base.org",
  vaultAddress,
  sharesAtomic = 1_000_000n,
}) {
  const padded = sharesAtomic.toString(16).padStart(64, "0");
  const res = await fetch(rpcUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "eth_call",
      params: [{ to: vaultAddress, data: "0x07a2d13a" + padded }, "latest"],
    }),
  });
  const json = await res.json();
  if (!json.result || json.result === "0x") throw new Error("Empty eth_call result");
  return BigInt(json.result);
}
`,
    },
    {
      name: "src/x402-oracle-client.mjs",
      content: `/**
 * YieldPulse x402 Pre-Flight Client (inspects HTTP 402 PAYMENT-REQUIRED requirements)
 */
export async function probeYieldOracle({ chain = "Base", asset = "USDC", capital = 10000, days = 30 } = {}) {
  const url = \`https://yieldpulse.psyverse.fun/api/yield-oracle?chain=\${encodeURIComponent(chain)}&asset=\${encodeURIComponent(asset)}&capital=\${capital}&days=\${days}\`;
  const res = await fetch(url);
  if (res.status === 402) {
    const challenge = await res.json();
    return { status: 402, paymentRequired: challenge.accepts?.[0] || null, challenge };
  }
  return { status: res.status, data: await res.json() };
}
`,
    },
    {
      name: "config/treasury-policy.json",
      content: JSON.stringify(
        {
          minPoolTvlUsd: 5000000,
          maxRewardDependencyPct: 45,
          allowImpermanentLoss: false,
          minSpreadToRebalancePct: 1.2,
          maxPaybackDays: 21,
          allocationTiers: {
            corePct: 60,
            satellitePct: 30,
            liquidReservePct: 10,
          },
          allowedChains: ["Base", "Arbitrum", "Optimism", "Ethereum", "Polygon"],
        },
        null,
        2
      ),
    },
    {
      name: "scripts/cron-alert.sh",
      content: `#!/usr/bin/env bash
set -euo pipefail
CHAIN="\${1:-Base}"
ASSET="\${2:-USDC}"
CAPITAL="\${3:-10000}"
curl -sS "https://yieldpulse.psyverse.fun/api/yields?chain=\${CHAIN}&asset=\${ASSET}&capital=\${CAPITAL}&days=30" | node -e "
const d = JSON.parse(require('fs').readFileSync(0,'utf8'));
for (const p of (d.topPools||[]).slice(0,3)) {
  console.log([p.chain, p.project, p.symbol, 'NetAPY='+p.netApyPct+'%', 'Grade='+p.grade, 'TVL=$'+Math.round(p.tvlUsd/1e6)+'M'].join(' | '));
}
"
`,
    },
  ];
}
