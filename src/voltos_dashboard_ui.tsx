import { assetUrl } from "./lib/assets";

export default function VoltosDashboardUI() {
  const heroImage = assetUrl("hero.png");
  const logoImage = assetUrl("logo.png");
  const stats = [
    { label: 'Active Cases', value: '128' },
    { label: 'AI Accuracy', value: '94%' },
    { label: 'Pending Review', value: '12' },
    { label: 'Resolved Today', value: '36' },
  ];

  const modules = [
    'Diagnosis Console',
    'Current Analyzer',
    'Panic Log Analyzer',
    'Restore Error Engine',
    'Fault Library',
    'Case History',
  ];

  const cases = [
    {
      model: 'iPhone 14 Pro Max',
      issue: 'No boot after current spike',
      status: 'Fusion review',
      confidence: '91%',
    },
    {
      model: 'Redmi K20 Pro',
      issue: '0.020A stop current',
      status: 'Need rails check',
      confidence: '84%',
    },
    {
      model: 'Samsung A52',
      issue: 'Auto restart during logo',
      status: 'Panic correlation',
      confidence: '88%',
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-white to-sky-50 text-slate-900">
      <div className="mx-auto max-w-7xl p-6 lg:p-8">
        <div className="grid gap-6 xl:grid-cols-[280px_1fr]">
          <aside className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="rounded-3xl border border-sky-100 bg-gradient-to-br from-sky-50 to-white p-5">
              <div className="flex items-center gap-4">
                <img
                  src={logoImage}
                  alt="VoltOS Logo"
                  className="h-12 w-12 object-contain"
                />

                <div>
                  <h1 className="text-xl font-semibold">
                    Volt<span className="text-sky-600">OS</span>
                  </h1>
                  <p className="text-xs font-medium text-sky-500">
                    AI Diagnostic OS
                  </p>
                  <p className="text-xs text-slate-500">
                    Think in Voltage.
                  </p>
                </div>
              </div>
            </div>

            <nav className="mt-6 space-y-2">
              {['Dashboard', 'Diagnosis', 'Cases', 'Analytics', 'Knowledge', 'Settings'].map((item) => (
                <button
                  key={item}
                  className={`w-full rounded-2xl px-4 py-3 text-left text-sm font-medium transition ${
                    item === 'Dashboard'
                      ? 'bg-sky-600 text-white shadow'
                      : 'bg-slate-50 text-slate-700 hover:bg-sky-50 hover:text-sky-700'
                  }`}
                >
                  {item}
                </button>
              ))}
            </nav>

            <div className="mt-6 rounded-3xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-500">
                System Status
              </p>

              <div className="mt-4 space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span>Fusion Engine</span>
                  <span className="rounded-full bg-emerald-100 px-3 py-1 text-emerald-700">
                    Online
                  </span>
                </div>

                <div className="flex items-center justify-between text-sm">
                  <span>Reply Intelligence</span>
                  <span className="rounded-full bg-emerald-100 px-3 py-1 text-emerald-700">
                    Ready
                  </span>
                </div>

                <div className="flex items-center justify-between text-sm">
                  <span>Case Sync</span>
                  <span className="rounded-full bg-sky-100 px-3 py-1 text-sky-700">
                    Live
                  </span>
                </div>
              </div>
            </div>
          </aside>

          <main className="space-y-6">
            <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
              <div className="relative">
                <img
                  src={heroImage}
                  alt="VoltOS Hero"
                  className="h-[260px] w-full object-cover opacity-90"
                />

                <div className="absolute inset-0 flex items-center bg-white/70 px-8 backdrop-blur-sm">
                  <div>
                    <h2 className="text-4xl font-semibold text-slate-900">
                      VoltOS AI Diagnosis Engine
                    </h2>
                    <p className="mt-2 text-slate-600">
                      Think in Voltage. Precision motherboard diagnostics.
                    </p>
                  </div>
                </div>
              </div>
            </section>

            <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              {stats.map((item) => (
                <div
                  key={item.label}
                  className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <p className="text-sm text-slate-500">{item.label}</p>
                  <p className="mt-3 text-3xl font-semibold">{item.value}</p>
                </div>
              ))}
            </section>

            <section className="grid gap-6 xl:grid-cols-[1fr_360px]">
              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-slate-500">Core Modules</p>
                    <h3 className="mt-1 text-2xl font-semibold">
                      Diagnosis Workspace
                    </h3>
                  </div>

                  <button className="rounded-2xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                    Manage
                  </button>
                </div>

                <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {modules.map((item) => (
                    <div
                      key={item}
                      className="rounded-3xl bg-slate-50 p-5 ring-1 ring-slate-200 transition hover:ring-sky-300"
                    >
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-100 text-sky-700 shadow-sm">
                        <span className="text-xl">⚙️</span>
                      </div>

                      <h4 className="mt-4 text-lg font-semibold">{item}</h4>

                      <p className="mt-2 text-sm leading-6 text-slate-600">
                        Fast access to technician-grade diagnostics with clean
                        visuals and better readability.
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                <p className="text-sm text-slate-500">Recent Cases</p>
                <h3 className="mt-1 text-2xl font-semibold">Live Queue</h3>

                <div className="mt-6 space-y-4">
                  {cases.map((item) => (
                    <div
                      key={item.model}
                      className="rounded-3xl bg-slate-50 p-4 ring-1 ring-slate-200"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold text-slate-900">
                            {item.model}
                          </p>
                          <p className="mt-1 text-sm text-slate-600">
                            {item.issue}
                          </p>
                        </div>

                        <span className="rounded-full bg-sky-100 px-3 py-1 text-xs font-medium text-sky-700">
                          {item.confidence}
                        </span>
                      </div>

                      <p className="mt-3 text-sm font-medium text-slate-700">
                        {item.status}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </main>
        </div>
      </div>
    </div>
  );
}
