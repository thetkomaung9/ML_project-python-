type PortfolioTotals = {
  stock: number;
  bond: number;
  cash: number;
};

type SignalItem = {
  ticker: string;
  risk_class: string;
  direction_class: string;
  allocation_class: string;
  stock_weight: number;
  bond_weight: number;
  cash_weight: number;
  comment: string;
  warnings: string[];
};

type DashboardPayload = {
  as_of_date: string | null;
  model_version: string;
  horizon: string;
  data_source: {
    provider?: string;
    status?: string;
    input_dir?: string;
  };
  portfolio_totals: PortfolioTotals;
  latest_signals: SignalItem[];
  insights: string[];
  validation?: {
    ok?: boolean;
    messages?: Array<{ level?: string; code?: string; message?: string }>;
  };
};

const ASSETS = "QQQ,SPY,AAPL,SOXX,NVDA";
const HORIZON = "10D";

const CLASSIFICATION_PERFORMANCE = [
  { task: "High-Vol (5D)", accuracy: "71.0%", rocAuc: "76.4%", weak: false },
  { task: "High-Vol (10D)", accuracy: "72.0%", rocAuc: "78.5%", weak: false },
  { task: "High-Vol (20D)", accuracy: "71.9%", rocAuc: "76.8%", weak: false },
  { task: "Down-Risk", accuracy: "54.3%", rocAuc: "51.7%", weak: true },
  { task: "Up-Strength (5D)", accuracy: "74.4%", rocAuc: "80.6%", weak: false },
  { task: "Up-Strength (10D)", accuracy: "77.9%", rocAuc: "83.6%", weak: false },
  { task: "Up-Strength (20D)", accuracy: "79.1%", rocAuc: "85.0%", weak: false },
] as const;

const BACKTEST_BENCHMARKS = [
  { portfolio: "Strategy (after cost)", cagr: "16.8%", maxDd: "-25.3%", sharpe: "1.28" },
  { portfolio: "Buy & Hold", cagr: "20.4%", maxDd: "-35.1%", sharpe: "1.00" },
  { portfolio: "60/40 Benchmark", cagr: "13.1%", maxDd: "-27.8%", sharpe: "1.05" },
  { portfolio: "Static 50/30/20", cagr: "11.2%", maxDd: "-23.0%", sharpe: "1.08" },
] as const;

const MODEL_LIMITATIONS = [
  "Overfitting risk: heavily tuned on one historical window",
  "Backtested only - no live forward-test yet",
  "Down-risk prediction is near-random (AUC 0.517)",
  "Dashboard reflects a static snapshot, not live-updating data",
] as const;

function apiBaseUrl() {
  return process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8000";
}

async function fetchDashboard(): Promise<{ data?: DashboardPayload; error?: string }> {
  const url = `${apiBaseUrl()}/dashboard?assets=${ASSETS}&horizon=${HORIZON}`;

  try {
    const response = await fetch(url, { next: { revalidate: 60 } });
    if (!response.ok) {
      const body = await response.text();
      return { error: `Backend returned ${response.status}. ${body || response.statusText}` };
    }
    return { data: (await response.json()) as DashboardPayload };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Unable to reach the backend dashboard endpoint.",
    };
  }
}

function pct(value: number) {
  return `${(value * 100).toFixed(1)}%`;
}

function riskClassName(riskClass: string) {
  const normalized = riskClass.toUpperCase();
  if (normalized === "NORMAL") return "bg-emerald-50 text-emerald-700 ring-emerald-200";
  if (normalized === "WATCH") return "bg-amber-50 text-amber-700 ring-amber-200";
  if (normalized === "HIGH") return "bg-red-50 text-red-700 ring-red-200";
  return "bg-slate-50 text-slate-700 ring-slate-200";
}

function translateComment(comment: string) {
  const translations: Record<string, string> = {
    "위험 상태는 정상이며 중립적 참여 구간입니다.": "Risk conditions are normal, with a neutral participation signal.",
    "하락 강화와 고변동 가능성이 있어 비중 확대를 보수적으로 판단해야 합니다.":
      "Downside strength and elevated volatility risk are present, so increasing exposure should be considered conservatively.",
  };

  return translations[comment] ?? comment;
}

function translateInsight(insight: string) {
  const portfolioMatch = insight.match(
    /^현재 전체 포트폴리오 비중은 주식 ([\d.]+)%, 채권 ([\d.]+)%, 현금 ([\d.]+)%입니다\.$/,
  );
  if (portfolioMatch) {
    const [, stock, bond, cash] = portfolioMatch;
    return `Current portfolio allocation is ${stock}% stocks, ${bond}% bonds, and ${cash}% cash.`;
  }

  const cautionMatch = insight.match(/^(.+)는 하락 강화 또는 고변동 신호가 상대적으로 높아 비중 확대에 주의가 필요합니다\.$/);
  if (cautionMatch) {
    return `${cautionMatch[1]} has relatively high downside-strength or high-volatility signals; be careful before increasing exposure.`;
  }

  const normalMatch = insight.match(/^분석된 (\d+)개 종목 중 (\d+)개가 NORMAL 상태입니다\.$/);
  if (normalMatch) {
    const [, total, normal] = normalMatch;
    return `${normal} of ${total} analyzed assets are in a NORMAL regime.`;
  }

  return insight;
}

function AllocationDonut({ totals }: { totals: PortfolioTotals }) {
  const stock = Math.max(0, totals.stock * 100);
  const bond = Math.max(0, totals.bond * 100);
  const cash = Math.max(0, totals.cash * 100);
  const background = `conic-gradient(#2563eb 0 ${stock}%, #14b8a6 ${stock}% ${stock + bond}%, #f59e0b ${
    stock + bond
  }% ${stock + bond + cash}%, #d8ddd2 ${stock + bond + cash}% 100%)`;

  return (
    <div className="flex items-center gap-6">
      <div
        aria-label="Portfolio allocation donut"
        className="relative h-36 w-36 shrink-0 rounded-full"
        style={{ background }}
      >
        <div className="absolute inset-5 rounded-full bg-white" />
      </div>
      <div className="grid min-w-0 gap-3 text-sm">
        <Legend color="bg-blue-600" label="Stock" value={pct(totals.stock)} />
        <Legend color="bg-teal-500" label="Bond" value={pct(totals.bond)} />
        <Legend color="bg-amber-500" label="Cash" value={pct(totals.cash)} />
      </div>
    </div>
  );
}

function Legend({ color, label, value }: { color: string; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className={`h-3 w-3 rounded-full ${color}`} />
      <span className="w-14 text-slate-600">{label}</span>
      <span className="font-semibold text-ink">{value}</span>
    </div>
  );
}

function SummaryCard({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <section className="rounded-lg bg-white p-5 shadow-soft ring-1 ring-black/5">
      <p className="text-sm font-medium text-slate-500">{label}</p>
      <p className={`mt-3 text-4xl font-semibold ${tone}`}>{value}</p>
    </section>
  );
}

function ErrorPanel({ message }: { message: string }) {
  return (
    <main className="min-h-screen bg-panel px-5 py-8 text-ink sm:px-8">
      <section className="mx-auto max-w-3xl rounded-lg bg-white p-6 shadow-soft ring-1 ring-red-100">
        <p className="text-sm font-semibold uppercase tracking-wide text-red-700">Dashboard unavailable</p>
        <h1 className="mt-3 text-2xl font-semibold">Backend request failed</h1>
        <p className="mt-4 text-sm leading-6 text-slate-700">{message}</p>
      </section>
    </main>
  );
}

function ModelValidationSection() {
  return (
    <section className="mt-6 rounded-lg bg-white shadow-soft ring-1 ring-black/5">
      <div className="border-b border-black/10 px-5 py-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Reference</p>
        <h2 className="mt-1 text-lg font-semibold">Model Validation</h2>
      </div>

      <div className="grid gap-5 p-5 lg:grid-cols-2">
        <div>
          <h3 className="text-sm font-semibold text-ink">Classification Performance</h3>
          <div className="mt-3 overflow-hidden rounded-lg ring-1 ring-black/5">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Task</th>
                  <th className="px-4 py-2.5 text-right">Accuracy</th>
                  <th className="px-4 py-2.5 text-right">ROC-AUC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {CLASSIFICATION_PERFORMANCE.map((row) => (
                  <tr key={row.task} className={row.weak ? "bg-amber-50/70" : undefined}>
                    <td className="px-4 py-3 font-medium text-slate-800">
                      <div className="flex flex-wrap items-center gap-2">
                        <span>{row.task}</span>
                        {row.weak ? (
                          <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${riskClassName("WATCH")}`}>
                            Near random
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-700">{row.accuracy}</td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-700">{row.rocAuc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-ink">Backtest vs. Benchmarks</h3>
          <p className="mt-1 text-xs text-slate-500">QQQ, 2013-2026</p>
          <div className="mt-3 overflow-hidden rounded-lg ring-1 ring-black/5">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Portfolio</th>
                  <th className="px-4 py-2.5 text-right">CAGR</th>
                  <th className="px-4 py-2.5 text-right">Max DD</th>
                  <th className="px-4 py-2.5 text-right">Sharpe</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {BACKTEST_BENCHMARKS.map((row) => (
                  <tr key={row.portfolio}>
                    <td className="px-4 py-3 font-medium text-slate-800">{row.portfolio}</td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-700">{row.cagr}</td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-700">{row.maxDd}</td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-700">{row.sharpe}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-lg bg-amber-50 p-4 text-xs text-amber-900 ring-1 ring-amber-200 lg:col-span-2">
          <h3 className="font-semibold">Limitations</h3>
          <ul className="mt-2 grid gap-1.5 leading-5 sm:grid-cols-2">
            {MODEL_LIMITATIONS.map((limitation) => (
              <li key={limitation} className="flex gap-2">
                <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-amber-600" />
                <span>{limitation}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

export default async function DashboardPage() {
  const { data, error } = await fetchDashboard();

  if (error || !data) {
    return <ErrorPanel message={error ?? "Dashboard response was empty."} />;
  }

  return (
    <main className="min-h-screen bg-panel px-5 py-8 text-ink sm:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="flex flex-col gap-5 border-b border-black/10 pb-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-slate-500">Portfolio Regime Advisor</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-normal sm:text-4xl">Risk Regime Dashboard</h1>
          </div>
          <dl className="grid gap-3 text-sm sm:grid-cols-3 lg:min-w-[580px]">
            <HeaderMetric label="Model" value={data.model_version} />
            <HeaderMetric label="As of" value={data.as_of_date ?? "Unknown"} />
            <HeaderMetric label="Source" value={`${data.data_source.status ?? "unknown"} · ${data.horizon}`} />
          </dl>
        </header>

        {data.validation?.ok === false ? (
          <section className="mt-6 rounded-lg bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-200">
            {(data.validation.messages ?? []).map((message, index) => (
              <p key={`${message.code ?? "message"}-${index}`}>{message.message}</p>
            ))}
          </section>
        ) : null}

        <section className="mt-8 grid gap-4 md:grid-cols-3">
          <SummaryCard label="Stock Weight" value={pct(data.portfolio_totals.stock)} tone="text-blue-700" />
          <SummaryCard label="Bond Weight" value={pct(data.portfolio_totals.bond)} tone="text-teal-700" />
          <SummaryCard label="Cash Weight" value={pct(data.portfolio_totals.cash)} tone="text-amber-700" />
        </section>

        <section className="mt-6 rounded-lg bg-white p-5 shadow-soft ring-1 ring-black/5">
          <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-xl font-semibold">Portfolio Allocation</h2>
              <p className="mt-1 text-sm text-slate-600">{data.data_source.provider ?? "prediction_file"}</p>
            </div>
            <AllocationDonut totals={data.portfolio_totals} />
          </div>
        </section>

        <section className="mt-8 overflow-hidden rounded-lg bg-white shadow-soft ring-1 ring-black/5">
          <div className="border-b border-black/10 px-5 py-4">
            <h2 className="text-xl font-semibold">Latest Signals</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Ticker</th>
                  <th className="px-5 py-3">Risk</th>
                  <th className="px-5 py-3">Direction</th>
                  <th className="px-5 py-3">Allocation</th>
                  <th className="px-5 py-3">Stock</th>
                  <th className="px-5 py-3">Comment</th>
                  <th className="px-5 py-3">Warnings</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.latest_signals.length > 0 ? (
                  data.latest_signals.map((signal) => (
                    <tr key={signal.ticker} className="align-top">
                      <td className="px-5 py-4 font-semibold">{signal.ticker}</td>
                      <td className="px-5 py-4">
                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${riskClassName(signal.risk_class)}`}>
                          {signal.risk_class}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-slate-700">{signal.direction_class}</td>
                      <td className="px-5 py-4 text-slate-700">{signal.allocation_class}</td>
                      <td className="px-5 py-4 font-semibold">{pct(signal.stock_weight)}</td>
                      <td className="max-w-md px-5 py-4 leading-6 text-slate-700">
                        {signal.comment ? translateComment(signal.comment) : "No comment"}
                      </td>
                      <td className="px-5 py-4 text-slate-600">{signal.warnings.length ? signal.warnings.join(", ") : "None"}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td className="px-5 py-8 text-center text-slate-600" colSpan={7}>
                      No latest signals returned by the backend.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <ModelValidationSection />

        <section className="mt-8 rounded-lg bg-ink p-6 text-white shadow-soft">
          <h2 className="text-xl font-semibold">Insights</h2>
          {data.insights.length > 0 ? (
            <ul className="mt-4 grid gap-3 text-sm leading-6 text-white/85">
              {data.insights.map((insight) => (
                <li key={insight} className="flex gap-3">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-300" />
                  <span>{translateInsight(insight)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-white/75">No insights returned by the backend.</p>
          )}
        </section>
      </div>
    </main>
  );
}

function HeaderMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-white px-4 py-3 shadow-soft ring-1 ring-black/5">
      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-1 truncate font-semibold text-ink" title={value}>
        {value}
      </dd>
    </div>
  );
}
