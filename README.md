# YieldPulse x402

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-gewenbo01-debug-yieldpulse-x402-e2e7b7ed/badge.svg)](https://www.tensorblock.co/mcp/servers/github-gewenbo01-debug-yieldpulse-x402-e2e7b7ed)

**Live Multi-Chain DeFi & Stablecoin Net-APY Oracle, Gas-Breakeven Calculator, and Autonomous Treasury Bot Kit.**

Chasing 35% headline farm APYs or parking USDC on Ethereum mainnet silently loses 40%–90% of returns to $14.50+ L1 gas and token emission decay. YieldPulse x402 queries live DefiLlama pool telemetry across Base, Arbitrum, Optimism, Polygon, Ethereum, and Solana, computes exact gas-adjusted Net APY and break-even deposit thresholds, and flags reward-emission traps.

## Links

- **Live:** [yieldpulse.psyverse.fun](https://yieldpulse.psyverse.fun)
- **GitHub:** [github.com/gewenbo01-debug/yieldpulse-x402](https://github.com/gewenbo01-debug/yieldpulse-x402)
- **MCP Endpoint:** `https://yieldpulse.psyverse.fun/mcp`
- **x402 Paid Oracle ($0.01 Base USDC):** `https://yieldpulse.psyverse.fun/api/yield-oracle`
- **All-12 Sovereign AI Bundle ($59):** [sovereign-ai.psyverse.fun](https://sovereign-ai.psyverse.fun)

## Quick Start (CLI & Local stdio MCP)

```bash
# Scan Base USDC yields for $5,000 over 30 days
npx -y github:gewenbo01-debug/yieldpulse-x402 --scan Base USDC 5000 30

# Compare 6 chains side-by-side for $10,000 USDC
npx -y github:gewenbo01-debug/yieldpulse-x402 --compare USDC 10000 30

# Run local stdio MCP server for Claude Desktop / Cursor
npx -y github:gewenbo01-debug/yieldpulse-x402 --stdio
```

## Autonomous Treasury & Yield Bot Kit ($29)

Self-serve unlock via USDC/USDT on Base, Arbitrum, Polygon, Ethereum, or Optimism (`0x240C74A953Fc04Fe8cD713c68b53e94d9b449F8C` / `gewenbo.eth`) or PayPal/WeChat/Alipay at [psyverse.fun/payment](https://psyverse.fun/payment).

## About

Part of the [Psyverse](https://psyverse.fun) portfolio by [Gewenbo](https://psyverse.fun).
