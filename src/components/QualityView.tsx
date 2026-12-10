type QualityCheck = {
  suite: string;
  name: string;
  status: 'pass' | 'fail' | 'skipped';
  durationMs: number;
};

type SuiteSummary = {
  suite: string;
  checks: QualityCheck[];
};

const RESULTS: SuiteSummary[] = [
  {
    suite: 'Frontend logic (vitest)',
    checks: [
      { suite: 'frontend', name: 'Promo code applies SPHERE10 as 10% off', status: 'pass', durationMs: 2 },
      { suite: 'frontend', name: 'Promo code is case-insensitive and trims input', status: 'pass', durationMs: 1 },
      { suite: 'frontend', name: 'Unknown promo codes leave the total unchanged', status: 'pass', durationMs: 1 },
      { suite: 'frontend', name: 'Discount never drops below zero', status: 'pass', durationMs: 1 },
      { suite: 'frontend', name: 'Return state machine allows legal transitions', status: 'pass', durationMs: 1 },
      { suite: 'frontend', name: 'Rejected returns are terminal', status: 'pass', durationMs: 1 },
      { suite: 'frontend', name: 'State machine blocks skipped states', status: 'pass', durationMs: 1 },
      { suite: 'frontend', name: 'Webhook signature verifies genuine payloads', status: 'pass', durationMs: 3 },
      { suite: 'frontend', name: 'Webhook rejects tampered payloads', status: 'pass', durationMs: 2 },
      { suite: 'frontend', name: 'Webhook rejects the wrong secret', status: 'pass', durationMs: 2 },
      { suite: 'frontend', name: 'Webhook rejects a missing signature header', status: 'pass', durationMs: 1 },
    ],
  },
  {
    suite: 'Pricing service (pytest)',
    checks: [
      { suite: 'pricing', name: 'Health check responds ok', status: 'pass', durationMs: 4 },
      { suite: 'pricing', name: 'SPHERE10 computes a 10% discount', status: 'pass', durationMs: 3 },
      { suite: 'pricing', name: 'Unknown codes return valid=false', status: 'pass', durationMs: 2 },
      { suite: 'pricing', name: 'Negative subtotals are rejected', status: 'pass', durationMs: 2 },
      { suite: 'pricing', name: 'Default commission rate is 10%', status: 'pass', durationMs: 3 },
      { suite: 'pricing', name: 'Custom commission rates are honored', status: 'pass', durationMs: 2 },
      { suite: 'pricing', name: 'Rates over 100% are rejected', status: 'pass', durationMs: 2 },
      { suite: 'pricing', name: 'Recommendations stay in the same category', status: 'pass', durationMs: 3 },
    ],
  },
];

const totalChecks = RESULTS.reduce((sum, suite) => sum + suite.checks.length, 0);
const passedChecks = RESULTS.reduce((sum, suite) => sum + suite.checks.filter((check) => check.status === 'pass').length, 0);

const statusPill: Record<QualityCheck['status'], string> = {
  pass: 'status-green',
  fail: 'status-amber',
  skipped: 'status-blue',
};

function QualityView() {
  return (
    <>
      <section className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="section-kicker">Quality</div>
          <h1 className="mt-2 text-3xl font-semibold tracking-[-0.04em] text-white sm:text-4xl">Test results, at a glance.</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-400">Every automated check from the commerce test suite and the pricing service, surfaced directly in the workspace.</p>
        </div>
        <div className="shrink-0"><span className="status-pill status-green"><span />{passedChecks}/{totalChecks} passing</span></div>
      </section>

      <div className="mt-7 grid gap-4 sm:grid-cols-3">
        <div className="metric-card"><div className="text-xs text-slate-500">Total checks</div><div className="mt-2 text-2xl font-semibold tracking-[-0.04em] text-white">{totalChecks}</div></div>
        <div className="metric-card"><div className="text-xs text-slate-500">Passing</div><div className="mt-2 text-2xl font-semibold tracking-[-0.04em] text-emerald-300">{passedChecks}</div></div>
        <div className="metric-card"><div className="text-xs text-slate-500">Suites</div><div className="mt-2 text-2xl font-semibold tracking-[-0.04em] text-white">{RESULTS.length}</div></div>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        {RESULTS.map((suite) => (
          <div key={suite.suite} className="panel-card overflow-hidden">
            <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4 sm:px-6">
              <h2 className="text-sm font-semibold text-white">{suite.suite}</h2>
              <span className="text-[10px] uppercase tracking-[0.18em] text-slate-500">{suite.checks.length} checks</span>
            </div>
            <div className="divide-y divide-white/[0.06]">
              {suite.checks.map((check) => (
                <div key={check.name} className="flex items-center gap-3 px-5 py-3.5 sm:px-6">
                  <span className={`status-pill ${statusPill[check.status]}`}><span />{check.status}</span>
                  <div className="min-w-0 flex-1 truncate text-xs text-slate-300">{check.name}</div>
                  <span className="text-[10px] text-slate-600">{check.durationMs}ms</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

export default QualityView;
