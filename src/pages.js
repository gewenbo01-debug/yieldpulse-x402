/**
 * Server-rendered Live Multi-Chain DeFi & Stablecoin Net-APY Calculator UI,
 * shareable SSR reports, SVG README badges, and FAQPage SEO comparison guides.
 */

import {
  CANONICAL_URL,
  EVM_PAYMENT_CHAINS,
  GITHUB_REPO_URL,
  GLAMA_BADGE_URL,
  GLAMA_CONNECTOR_URL,
  HUB_URL,
  PAYMENT_PORTAL,
  PAYPAL_URL,
  PAY_TO_ADDRESS,
  PRICING,
  SERVICE_NAME,
  YIELDPULSE_GUIDES,
} from "./config.js";
import { getKitManifest } from "./txVerifier.js";

function esc(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function fmtUsd(n) {
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(0)}K`;
  return `$${Number(n || 0).toFixed(0)}`;
}

function layoutHtml({ title, description, canonicalUrl, extraHead = "", bodyHtml }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${esc(title)}</title>
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="description" content="${esc(description)}" />
  <meta name="author" content="Gewenbo" />
  <link rel="canonical" href="${esc(canonicalUrl)}" />
  <link rel="alternate" hreflang="en" href="${esc(canonicalUrl)}" />
  <link rel="alternate" hreflang="x-default" href="${esc(canonicalUrl)}" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:url" content="${esc(canonicalUrl)}" />
  <meta property="og:site_name" content="Psyverse" />
  <meta property="og:type" content="website" />
  <meta property="og:image" content="${CANONICAL_URL}/og.png" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(title)}" />
  <meta name="twitter:description" content="${esc(description)}" />
  <meta name="twitter:image" content="${CANONICAL_URL}/og.png" />
  <meta name="theme-color" content="#070C17" />
  <link rel="icon" href="/icon.svg" type="image/svg+xml" />
  <script defer src="https://dashboard.psyverse.fun/tracker.js"></script>
  ${extraHead}
  <style>
    :root { --bg: #070c17; --card: #0e1628; --bd: #1f2f4d; --ink: #f8fafc; --muted: #94a3b8; --accent: #10b981; --sky: #38bdf8; --good: #34d399; --warn: #fbbf24; --bad: #f87171; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: ui-sans-serif, system-ui, -apple-system, sans-serif; background: radial-gradient(circle at top right, #0a2520 0%, var(--bg) 52%); color: var(--ink); line-height: 1.6; }
    a { color: var(--sky); text-decoration: none; }
    a:hover { text-decoration: underline; }
    .wrap { max-width: 1060px; margin: 0 auto; padding: 64px 20px 64px; }
    .nav { display: flex; flex-wrap: wrap; gap: 16px; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--bd); padding-bottom: 16px; margin-bottom: 26px; }
    .brand { font-weight: 800; font-size: 1.15rem; color: #fff; display: flex; align-items: center; gap: 8px; }
    .nav-links { display: flex; flex-wrap: wrap; gap: 14px; font-size: 0.9rem; }
    .card { background: var(--card); border: 1px solid var(--bd); border-radius: 14px; padding: 22px; margin-bottom: 20px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px; }
    h1 { font-size: 2.0rem; line-height: 1.22; margin: 0 0 12px; }
    h2 { font-size: 1.26rem; margin: 0 0 12px; }
    p { color: var(--muted); margin: 0 0 12px; }
    input, select { width: 100%; padding: 11px 14px; border-radius: 10px; border: 1px solid #294068; background: #040812; color: #fff; font-size: 0.94rem; }
    button, .btn { display: inline-block; cursor: pointer; background: var(--accent); color: #04120c; font-weight: 800; border: none; border-radius: 10px; padding: 11px 18px; font-size: 0.94rem; }
    .btn-ghost { background: transparent; border: 1px solid #2e4873; color: #e2e8f0; }
    .pill { display: inline-block; font-size: 0.78rem; padding: 3px 10px; border-radius: 999px; border: 1px solid #1e4b3c; color: #a7f3d0; margin-right: 6px; margin-bottom: 6px; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.84rem; }
    pre { background: #040812; border: 1px solid var(--bd); border-radius: 10px; padding: 14px; overflow-x: auto; font-size: 0.82rem; color: #e2e8f0; white-space: pre-wrap; word-break: break-word; }
    .grade-A, .grade-B { color: var(--good); font-weight: 800; }
    .grade-C { color: var(--warn); font-weight: 800; }
    .grade-D, .grade-F { color: var(--bad); font-weight: 800; }
    table { width: 100%; border-collapse: collapse; font-size: 0.88rem; margin-top: 10px; }
    th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid var(--bd); }
    footer { border-top: 1px solid var(--bd); margin-top: 40px; padding-top: 20px; font-size: 0.86rem; color: var(--muted); display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px; align-items: center; }
  </style>
</head>
<body>
  <div class="wrap">
    <nav class="nav">
      <a class="brand" href="/"><img src="/icon.svg" width="24" height="24" alt="" />${esc(SERVICE_NAME)}</a>
      <div class="nav-links">
        <a href="#scanner">Live Yield Scanner</a>
        <a href="#kit">$29 Treasury Kit</a>
        <a href="/report?chain=Base&asset=USDC&capital=5000&days=30">Live Report</a>
        <a href="${HUB_URL}">All-12 Bundle ($59)</a>
        <a href="${GITHUB_REPO_URL}" target="_blank" rel="noopener">GitHub</a>
      </div>
    </nav>
    ${bodyHtml}
    <footer>
      <div>Part of <a href="https://psyverse.fun">Psyverse</a> · <a href="${PAYMENT_PORTAL}">Payment Portal</a> · <a href="/llms.txt">llms.txt</a> · <a href="/openapi.json">OpenAPI</a> · <a href="/.well-known/x402.json">x402</a></div>
      <div><a href="${GLAMA_CONNECTOR_URL}" target="_blank" rel="noopener"><img src="${GLAMA_BADGE_URL}" alt="Glama MCP" height="20" onerror="this.style.display='none'" /></a></div>
    </footer>
  </div>
</body>
</html>`;
}

export function renderHomePage(baseUrl) {
  const manifest = getKitManifest();
  const ldJson = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: SERVICE_NAME,
    applicationCategory: "FinanceApplication",
    operatingSystem: "Any",
    url: `${CANONICAL_URL}/`,
    description:
      "Chasing 30% DeFi farm APYs loses $1,200+ to gas and emission decay—YieldPulse ranks 14,900+ live pools by gas-adjusted Net APY and risk grade.",
    offers: [
      { "@type": "Offer", price: "0", priceCurrency: "USD", description: "Free live multi-chain Net-APY yield scan & batch price sample" },
      { "@type": "Offer", price: "0.005", priceCurrency: "USD", description: "x402 batch historical token prices & block-by-timestamp oracle by DefiLlama" },
      { "@type": "Offer", price: "0.01", priceCurrency: "USD", description: "x402 cross-chain treasury allocation oracle" },
      { "@type": "Offer", price: String(PRICING.kitUsd), priceCurrency: "USD", description: "Autonomous Treasury & Yield Bot Kit ZIP" },
    ],
  });

  const bodyHtml = `
  <section class="card" style="border-color:#134e3a;background:linear-gradient(145deg,#0b1e1d 0%,#0b1222 100%)">
    <div>
      <span class="pill">Live Telemetry · 14,900+ Pools</span>
      <span class="pill">Base · Arbitrum · Ethereum · Solana</span>
      <span class="pill">Gas-Adjusted Net APY</span>
      <span class="pill">x402 $0.01 + MCP</span>
    </div>
    <h1>Stop Losing $1,400+/yr to Fake DeFi APYs and L1 Gas Drag</h1>
    <p style="font-size:1.05rem;color:#e2e8f0">
      Chasing 35% headline farm APYs or parking $5,000 on Ethereum mainnet loses 40%–90% of returns to $14.50+ round-trip gas and token emission decay—while idle Base USDC misses 5.5%+ organic yield. After 48 hours auditing 14,900+ live pools across 6 chains, we built a real-time Net-APY &amp; risk oracle, so you deploy capital only where net yield beats friction.
    </p>
    <div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:14px">
      <a class="btn" href="#scanner">Scan Live Yields Free</a>
      <a class="btn btn-ghost" href="#kit">Get $${PRICING.kitUsd} Treasury Bot Kit (${manifest.totalFiles} Files)</a>
      <a class="btn btn-ghost" href="/report?chain=Base&asset=USDC&capital=5000&days=30">View Live Base USDC Report</a>
    </div>
  </section>

  <section id="scanner" class="card">
    <h2>Live Gas-Adjusted Net APY &amp; Risk Scanner</h2>
    <p>Query real-time DefiLlama pools across Base, Arbitrum, Optimism, Polygon, Ethereum, and Solana. Automatically deducts round-trip gas, flags reward-emission dependency, and calculates your exact break-even capital.</p>
    <div class="grid" style="margin-bottom:12px">
      <div>
        <label class="mono" style="display:block;margin-bottom:6px">Chain</label>
        <select id="qChain">
          <option value="Base">Base</option>
          <option value="Arbitrum">Arbitrum</option>
          <option value="Optimism">Optimism</option>
          <option value="Polygon">Polygon</option>
          <option value="Ethereum">Ethereum</option>
          <option value="Solana">Solana</option>
          <option value="All">All Chains</option>
        </select>
      </div>
      <div>
        <label class="mono" style="display:block;margin-bottom:6px">Asset</label>
        <select id="qAsset">
          <option value="USDC">USDC</option>
          <option value="USDT">USDT</option>
          <option value="ETH">ETH</option>
          <option value="ALL">All Assets</option>
        </select>
      </div>
      <div>
        <label class="mono" style="display:block;margin-bottom:6px">Capital (USD)</label>
        <input id="qCapital" type="number" value="5000" min="1" />
      </div>
      <div>
        <label class="mono" style="display:block;margin-bottom:6px">Horizon (Days)</label>
        <input id="qDays" type="number" value="30" min="1" />
      </div>
    </div>
    <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">
      <button type="button" onclick="runYieldScan()">Scan Live Net Yields</button>
      <label class="mono" style="display:flex;align-items:center;gap:6px;cursor:pointer">
        <input id="qBridge" type="checkbox" style="width:auto" /> Include Bridge Fee
      </label>
      <span id="scanStatus" class="mono" style="color:var(--muted)">Ready</span>
    </div>
    <div id="scanOut" style="margin-top:16px"></div>
  </section>

  <section class="grid">
    <div class="card">
      <h2>What YieldPulse Flags Automatically</h2>
      <ul style="margin:0;padding-left:18px;color:var(--muted)">
        <li><strong>Gas Drag &amp; Negative Net APY</strong> (Ethereum L1 $14.50 vs Base $0.04)</li>
        <li><strong>Token Emission Traps</strong> (flags pools where &gt;40% of APY is volatile rewards)</li>
        <li><strong>Thin TVL Exit Risk</strong> (penalizes sub-$1M and sub-$10M liquidity pools)</li>
        <li><strong>Impermanent Loss Exposure</strong> (separates single-sided lending from LP pairs)</li>
        <li><strong>Break-Even Deposit Math</strong> (exact minimum USD needed to clear gas)</li>
      </ul>
    </div>
    <div class="card">
      <h2>AI Agent &amp; CLI Endpoints</h2>
      <p>Connect trading &amp; treasury agents directly to live yield telemetry via x402 or MCP:</p>
      <pre class="mono">npx -y github:gewenbo01-debug/yieldpulse-x402 --scan Base USDC 5000 30
GET  ${esc(baseUrl)}/api/yields?chain=Base&amp;asset=USDC&amp;capital=5000&amp;days=30
GET  ${esc(baseUrl)}/api/sample/batch-prices?coins=BTC,ETH,BASE:USDC
GET  ${esc(baseUrl)}/api/batch-prices?coins=BTC,ETH,BASE:USDC  ($0.005 Base USDC)
GET  ${esc(baseUrl)}/api/sample/block-by-timestamp?chain=base&amp;timestamp=1733800000
GET  ${esc(baseUrl)}/api/block-by-timestamp?chain=base&amp;timestamp=1733800000  ($0.005 Base USDC)
GET  ${esc(baseUrl)}/api/yield-oracle?chain=Base&amp;asset=USDC  ($0.01 Base USDC)
POST ${esc(baseUrl)}/mcp  (Streamable HTTP MCP · 7 annotated tools)</pre>
    </div>
  </section>

  <section id="kit" class="card" style="border-color:#334155">
    <h2>Autonomous Treasury &amp; Yield Bot Kit — $${PRICING.kitUsd} (Instant Delivery)</h2>
    <p>Includes ${manifest.totalFiles} zero-dependency production modules (${manifest.totalLines} lines): live pool monitor, anti-thrashing rebalance gate, ERC-4626 Base/Arbitrum vault share reader, x402 pre-flight client, and cron alert runner. Or unlock all 12 Sovereign kits ($288 value) for $59 at <a href="${HUB_URL}">Sovereign AI Hub</a>.</p>
    <div class="grid">
      <div>
        <table>
          <thead><tr><th>Kit File</th><th>Lines</th></tr></thead>
          <tbody>
            ${manifest.files.map((f) => `<tr><td class="mono">${esc(f.path)}</td><td>${f.lines}</td></tr>`).join("")}
          </tbody>
        </table>
      </div>
      <div>
        <div class="card" style="margin:0;background:#070d1b">
          <div class="mono" style="color:#a7f3d0;margin-bottom:8px">5-Chain USDC / USDT Self-Serve Unlock ($${PRICING.kitUsd}+)</div>
          <div class="mono" style="font-size:0.78rem;word-break:break-all;margin-bottom:10px">Pay To: ${PAY_TO_ADDRESS} (gewenbo.eth)</div>
          <select id="payChain" style="margin-bottom:8px">
            ${Object.entries(EVM_PAYMENT_CHAINS)
              .map(([k, v]) => `<option value="${k}">${esc(v.name)} (${Object.keys(v.tokens).join("/")})</option>`)
              .join("")}
          </select>
          <input id="txHash" placeholder="Paste 0x... transaction hash" style="margin-bottom:10px" />
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" onclick="verifyTx()">Verify &amp; Download ZIP</button>
            <a class="btn btn-ghost" href="${PAYPAL_URL}" target="_blank" rel="noopener">PayPal $${PRICING.kitUsd}</a>
            <a class="btn btn-ghost" href="${PAYMENT_PORTAL}" target="_blank" rel="noopener">WeChat / Alipay</a>
          </div>
          <div id="txOut" class="mono" style="margin-top:10px;font-size:0.82rem"></div>
        </div>
      </div>
    </div>
  </section>

  <section class="card">
    <h2>Stablecoin &amp; DeFi Net-Yield Comparison Guides</h2>
    <div class="grid">
      ${YIELDPULSE_GUIDES.map(
        (g) => `<div class="card" style="margin:0">
          <a href="/compare/${esc(g.slug)}"><strong>${esc(g.title)}</strong></a>
          <p style="margin-top:6px;font-size:0.86rem">${esc(g.description)}</p>
        </div>`
      ).join("")}
    </div>
  </section>

  <script>
    async function runYieldScan() {
      const status = document.getElementById('scanStatus');
      const out = document.getElementById('scanOut');
      const chain = document.getElementById('qChain').value;
      const asset = document.getElementById('qAsset').value;
      const capital = Number(document.getElementById('qCapital').value || 5000);
      const days = Number(document.getElementById('qDays').value || 30);
      const includeBridge = document.getElementById('qBridge').checked;
      status.textContent = 'Querying live pools...';
      try {
        const res = await fetch('/api/yields?chain=' + encodeURIComponent(chain) + '&asset=' + encodeURIComponent(asset) + '&capital=' + capital + '&days=' + days + '&includeBridge=' + includeBridge);
        const d = await res.json();
        if (!res.ok) {
          out.innerHTML = '<div style="color:var(--bad)">Error: ' + (d.message || d.error) + '</div>';
          status.textContent = 'Error';
          return;
        }
        status.textContent = 'Loaded ' + d.matchedPools + ' pools (' + d.dataSource + ')';
        const rows = (d.topPools || []).map(p =>
          '<tr><td>' + p.chain + '</td><td><strong>' + p.project + '</strong></td><td class="mono">' + p.symbol + '</td><td>$' + Math.round(p.tvlUsd/1e6) + 'M</td><td>' + p.headlineApyPct + '%</td><td class="grade-' + p.grade + '">' + p.netApyPct + '%</td><td>$' + p.netReturnUsd + '</td><td class="grade-' + p.grade + '">' + p.grade + ' (' + p.riskScore + ')</td><td class="mono">' + (p.flags.join(', ') || 'CLEAN') + '</td></tr>'
        ).join('');
        out.innerHTML = '<div style="margin-bottom:10px">Top Pick: <strong>' + (d.summary.bestProject || 'N/A') + ' ' + (d.summary.bestSymbol || '') + '</strong> · Net APY: <strong>' + d.summary.bestNetApyPct + '%</strong> · Est. Net Return (' + days + 'd): <strong>$' + d.summary.bestNetReturnUsd + '</strong> · <a href="/report?chain=' + encodeURIComponent(chain) + '&asset=' + encodeURIComponent(asset) + '&capital=' + capital + '&days=' + days + '">Shareable Report</a></div>' +
          '<table><thead><tr><th>Chain</th><th>Protocol</th><th>Symbol</th><th>TVL</th><th>Headline</th><th>Net APY</th><th>Net $</th><th>Grade</th><th>Flags</th></tr></thead><tbody>' + rows + '</tbody></table>';
      } catch (e) {
        status.textContent = 'Network error';
      }
    }
    async function verifyTx() {
      const out = document.getElementById('txOut');
      const chain = document.getElementById('payChain').value;
      const txHash = document.getElementById('txHash').value.trim();
      out.textContent = 'Verifying on-chain receipt...';
      try {
        const res = await fetch('/api/verify-tx', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chain, txHash })
        });
        const d = await res.json();
        if (d.ok) {
          out.innerHTML = 'Verified ' + d.amountUsd + ' ' + d.tokenSymbol + '! <a href="' + d.downloadUrl + '">Download Treasury Kit ZIP</a>';
        } else {
          out.textContent = 'Not verified: ' + (d.reason || d.error || 'unknown');
        }
      } catch (e) {
        out.textContent = 'Verification failed';
      }
    }
    runYieldScan();
  </script>`;

  return layoutHtml({
    title: "Stop Losing $1,400+/yr to 35% Fake DeFi APYs & Gas Drag | YieldPulse x402",
    description:
      "Chasing 35% DeFi APYs loses $1,400+ to gas & token emission traps. YieldPulse audits 14,900+ live pools across 6 chains by Net APY and risk grade.",
    canonicalUrl: `${CANONICAL_URL}/`,
    extraHead: `<script type="application/ld+json">${ldJson}</script>`,
    bodyHtml,
  });
}

export function renderReportPage(report, baseUrl) {
  const q = report.query || { chain: "Base", asset: "USDC", capitalUsd: 5000, days: 30 };
  const s = report.summary || {};
  const badgeUrl = `${baseUrl}/badge.svg?chain=${encodeURIComponent(q.chain)}&asset=${encodeURIComponent(q.asset)}`;
  const bodyHtml = report.error
    ? `<section class="card"><h1>Report Error</h1><p>${esc(report.error)}</p></section>`
    : `<section class="card">
        <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;align-items:center">
          <div>
            <span class="pill">${esc(q.chain)} · ${esc(q.asset)}</span>
            <span class="pill">$${esc(q.capitalUsd)} · ${esc(q.days)}d</span>
            <span class="pill">Source: ${esc(report.dataSource)}</span>
            <h1>Live Net-APY Yield Report</h1>
          </div>
          <img src="${esc(badgeUrl)}" alt="YieldPulse Badge" />
        </div>
        <p>Best risk-adjusted pool: <strong>${esc(s.bestProject)} ${esc(s.bestSymbol)}</strong> — Headline <strong>${s.bestHeadlineApyPct}%</strong>, Gas-Adjusted Net APY <strong class="grade-${esc(s.bestGrade)}">${s.bestNetApyPct}%</strong> (Est. Net Profit: <strong>$${s.bestNetReturnUsd}</strong> over ${q.days} days, Grade <strong>${esc(s.bestGrade)}</strong>).</p>
        <table>
          <thead><tr><th>Chain</th><th>Protocol</th><th>Symbol</th><th>TVL</th><th>Headline</th><th>Net APY</th><th>Net $</th><th>Min Break-Even</th><th>Grade</th></tr></thead>
          <tbody>
            ${(report.topPools || [])
              .map(
                (p) => `<tr><td>${esc(p.chain)}</td><td><strong>${esc(p.project)}</strong></td><td class="mono">${esc(p.symbol)}</td><td>${fmtUsd(p.tvlUsd)}</td><td>${p.headlineApyPct}%</td><td class="grade-${esc(p.grade)}">${p.netApyPct}%</td><td>$${p.netReturnUsd}</td><td>${p.minCapitalToBeatGasUsd ? "$" + p.minCapitalToBeatGasUsd : "N/A"}</td><td class="grade-${esc(p.grade)}">${esc(p.grade)} (${p.riskScore})</td></tr>`
              )
              .join("")}
          </tbody>
        </table>
      </section>
      <section class="card">
        <h2>6-Chain Net-Yield Comparison ($${esc(q.capitalUsd)} ${esc(q.asset)} / ${esc(q.days)}d)</h2>
        <table>
          <thead><tr><th>Chain</th><th>Top Protocol</th><th>Headline</th><th>Friction</th><th>Net APY</th><th>Net Return</th><th>Grade</th></tr></thead>
          <tbody>
            ${(report.crossChainMatrix || [])
              .map(
                (m) => `<tr><td><strong>${esc(m.chain)}</strong></td><td>${esc(m.topProject)} (${esc(m.symbol)})</td><td>${m.headlineApyPct}%</td><td>$${m.frictionUsd}</td><td class="grade-${esc(m.grade)}">${m.netApyPct}%</td><td>$${m.netReturnUsd}</td><td class="grade-${esc(m.grade)}">${esc(m.grade)}</td></tr>`
              )
              .join("")}
          </tbody>
        </table>
      </section>`;

  return layoutHtml({
    title: `Live ${q.chain} ${q.asset} Net-APY Yield Report | YieldPulse x402`,
    description: `Real-time gas-adjusted ${q.chain} ${q.asset} yields and 6-chain net return comparison for $${q.capitalUsd} over ${q.days} days.`,
    canonicalUrl: `${CANONICAL_URL}/report`,
    bodyHtml,
  });
}

export function renderComparePage(guide, report, baseUrl) {
  const faqJson = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: guide.faqQ,
        acceptedAnswer: { "@type": "Answer", text: guide.faqA },
      },
    ],
  });

  const bodyHtml = `
  <article class="card">
    <span class="pill">Live Telemetry Guide · ${esc(guide.keyword)}</span>
    <h1>${esc(guide.title)}</h1>
    ${guide.bodyParagraphs.map((p) => `<p style="color:#e2e8f0">${esc(p)}</p>`).join("")}
    <div class="card" style="background:#070d1b">
      <h2>FAQ: ${esc(guide.faqQ)}</h2>
      <p style="margin:0;color:#cbd5e1">${esc(guide.faqA)}</p>
    </div>
    <h2>Live ${esc(guide.chain)} ${esc(guide.asset)} Benchmark ($5,000 / 30 Days)</h2>
    <table>
      <thead><tr><th>Chain</th><th>Protocol</th><th>Symbol</th><th>TVL</th><th>Net APY</th><th>Net 30d Return</th><th>Grade</th></tr></thead>
      <tbody>
        ${(report.topPools || [])
          .map(
            (p) => `<tr><td>${esc(p.chain)}</td><td><strong>${esc(p.project)}</strong></td><td class="mono">${esc(p.symbol)}</td><td>${fmtUsd(p.tvlUsd)}</td><td class="grade-${esc(p.grade)}">${p.netApyPct}%</td><td>$${p.netReturnUsd}</td><td class="grade-${esc(p.grade)}">${esc(p.grade)}</td></tr>`
          )
          .join("")}
      </tbody>
    </table>
    <div style="margin-top:16px;display:flex;gap:10px;flex-wrap:wrap">
      <a class="btn" href="${esc(baseUrl)}/#scanner">Run Custom Capital Scan</a>
      <a class="btn btn-ghost" href="${esc(baseUrl)}/#kit">Get $${PRICING.kitUsd} Treasury Bot Kit</a>
    </div>
  </article>`;

  return layoutHtml({
    title: `${guide.title} | YieldPulse x402`,
    description: guide.description,
    canonicalUrl: `${CANONICAL_URL}/compare/${guide.slug}`,
    extraHead: `<script type="application/ld+json">${faqJson}</script>`,
    bodyHtml,
  });
}

export function renderBadgeSvg(report) {
  const best = report?.summary;
  const label = best?.bestNetApyPct ? `${best.bestNetApyPct}% Net (${best.bestGrade})` : "Live Check";
  const color = best?.bestGrade === "A" || best?.bestGrade === "B" ? "#10b981" : best?.bestGrade === "C" ? "#f59e0b" : "#38bdf8";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="210" height="22" role="img" aria-label="YieldPulse: ${esc(label)}">
  <rect width="105" height="22" rx="4" fill="#0f172a"/>
  <rect x="101" width="109" height="22" rx="4" fill="${color}"/>
  <text x="52" y="15" fill="#f8fafc" font-family="Verdana,sans-serif" font-size="11" text-anchor="middle">YieldPulse</text>
  <text x="155" y="15" fill="#04120c" font-family="Verdana,sans-serif" font-size="11" font-weight="bold" text-anchor="middle">${esc(label)}</text>
</svg>`;
}
