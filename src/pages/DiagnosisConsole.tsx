import { useState } from "react";
import { assetUrl } from "../lib/assets";

export default function VoltosDashboardUI() {
  const heroImage = assetUrl("hero.png");
  const logoImage = assetUrl("logo.png");
  const bootSequence = [
    "PP_VDD_MAIN",
    "PP1V8_ALWAYS",
    "PMU_CLK32K",
    "PMU_TO_AP_BUTTON_POWER_KEY_L",
    "PMU_TO_SYSTEM_COLD_RESET_L",
    "SYSTEM_ALIVE",
    "PP1V8_S4",
    "PP1V2_S4",
    "PP1V0_S4",
    "PP1V8_S2",
    "PP1V8_TOUCH_S2",
    "PP1V8_NFC_S2",
    "PP1V1_S2",
    "PP1V2_S2",
    "PP3V0_S2",
    "PP1V8_CODEC_VA_S2",
    "PP0V7_VDD_LOW_S2",
    "PP_SOC_S1",
    "PP_CPU_ECORE",
    "PP_CPU_PCORE",
    "PP_GPU",
    "PP_SRAM_S1",
    "PP0V9_S1",
    "PP0V6_VDDQL_S1",
    "PP2V63_NAND",
    "PP0V9_NAND",
    "PP1V2_IO_NAND",
    "PP3V0_DISPLAY",
    "PP1V0_DISPLAY_VDD",
    "PP_DISP_S1",
  ];

  const currentPatterns = [
    {
      id: "DC-START-001",
      label: "0.000A",
      stage: "MAIN",
      classification: "No start / main missing",
      rails: ["PP_VDD_MAIN"],
      checks: [
        "PP_VDD_MAIN voltage",
        "PP_VDD_MAIN resistance",
        "Main input path continuity",
      ],
      confidence: 72,
    },
    {
      id: "DC-START-003",
      label: "0.005A-0.020A",
      stage: "ALWAYS",
      classification: "Always domain stall",
      rails: ["PP1V8_ALWAYS", "PMU_CLK32K", "PMU_TO_SYSTEM_COLD_RESET_L"],
      checks: [
        "Check PP1V8_ALWAYS",
        "Check PMU_CLK32K",
        "Check PMU_TO_SYSTEM_COLD_RESET_L",
      ],
      confidence: 79,
    },
    {
      id: "DC-START-004",
      label: "0.020A-0.050A",
      stage: "S4",
      classification: "S4 stage stall",
      rails: ["PP1V8_S4", "PP1V2_S4", "PP1V0_S4"],
      checks: [
        "Measure PP1V8_S4",
        "Measure PP1V2_S4",
        "Check PP1V0_S4",
      ],
      confidence: 84,
    },
    {
      id: "DC-START-005",
      label: "0.050A-0.090A",
      stage: "S2",
      classification: "S2 stage stall",
      rails: ["PP1V8_S2", "PP1V1_S2", "PP1V2_S2", "PP0V7_VDD_LOW_S2"],
      checks: [
        "Check PP1V8_S2",
        "Check PP1V1_S2",
        "Check PP1V2_S2",
        "Check PP0V7_VDD_LOW_S2",
      ],
      confidence: 86,
    },
    {
      id: "DC-START-006",
      label: "0.090A-0.150A",
      stage: "S1",
      classification: "Compute stage issue",
      rails: ["PP_SOC_S1", "PP_CPU_ECORE", "PP_CPU_PCORE", "PP_GPU"],
      checks: [
        "Check PP_SOC_S1",
        "Check PP_CPU_ECORE",
        "Check PP_CPU_PCORE",
        "Check PP_GPU",
      ],
      confidence: 88,
    },
  ];

  const panicMap = {
    nand: {
      section: "NAND Flash",
      rails: ["PP2V63_NAND", "PP0V9_NAND", "PP1V2_IO_NAND"],
      checks: [
        "Check PP2V63_NAND",
        "Check PP0V9_NAND",
        "Check PP1V2_IO_NAND",
        "Inspect NAND area for heat / rework history",
      ],
      confidence: 91,
    },
    storage: {
      section: "NAND Flash",
      rails: ["PP2V63_NAND", "PP0V9_NAND", "PP1V2_IO_NAND"],
      checks: [
        "Check PP2V63_NAND",
        "Check PP0V9_NAND",
        "Check PP1V2_IO_NAND",
      ],
      confidence: 89,
    },
    cpu: {
      section: "Logic & Processing",
      rails: ["PP_SOC_S1", "PP_CPU_ECORE", "PP_CPU_PCORE"],
      checks: [
        "Check PP_SOC_S1",
        "Check PP_CPU_ECORE",
        "Check PP_CPU_PCORE",
      ],
      confidence: 87,
    },
    soc: {
      section: "Logic & Processing",
      rails: ["PP_SOC_S1", "PP_CPU_ECORE", "PP_CPU_PCORE", "PP_GPU", "PP_SRAM_S1"],
      checks: [
        "Check PP_SOC_S1",
        "Check PP_CPU_ECORE",
        "Check PP_CPU_PCORE",
        "Check PP_GPU",
      ],
      confidence: 86,
    },
    gpu: {
      section: "Display & Visual",
      rails: ["PP_GPU", "PP_SOC_S1"],
      checks: ["Check PP_GPU", "Check PP_SOC_S1"],
      confidence: 82,
    },
    audio: {
      section: "Audio & Feedback",
      rails: ["PP1V8_CODEC_VA_S2"],
      checks: ["Check PP1V8_CODEC_VA_S2", "Inspect codec path"],
      confidence: 77,
    },
  };

  const modelOptions = ["iPhone 11 Pro", "iPhone 12", "iPhone 13 Pro", "iPhone 14 Pro Max"];

  const [selectedNav, setSelectedNav] = useState("Diagnosis Console");
  const [model, setModel] = useState("iPhone 11 Pro");
  const [current, setCurrent] = useState("0.020");
  const [panicKeyword, setPanicKeyword] = useState("nand");
  const [symptom, setSymptom] = useState("Boot loop / restart");

  function parseCurrent(value) {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }

  function resolveCurrentPattern(value) {
    if (value === null) return null;
    if (value === 0) return currentPatterns[0];
    if (value >= 0.005 && value <= 0.02) return currentPatterns[1];
    if (value > 0.02 && value <= 0.05) return currentPatterns[2];
    if (value > 0.05 && value <= 0.09) return currentPatterns[3];
    if (value > 0.09 && value <= 0.15) return currentPatterns[4];
    return currentPatterns[4];
  }

  const currentValue = parseCurrent(current);
  const currentHit = resolveCurrentPattern(currentValue);
  const panicHit = panicMap[(panicKeyword || "").toLowerCase()] || null;

  const likelySection = panicHit?.section || currentHit?.stage || "Need More Data";
  const likelyRails = Array.from(new Set([...(panicHit?.rails || []), ...(currentHit?.rails || [])]));
  const likelyChecks = Array.from(new Set([...(panicHit?.checks || []), ...(currentHit?.checks || [])]));
  const confidence = Math.max(panicHit?.confidence || 0, currentHit?.confidence || 0, 62);

  const activeStageIndex = bootSequence.findIndex((rail) => likelyRails.includes(rail));

  const stats = [
    { label: "Detected Model", value: model },
    { label: "Current Stage", value: currentHit?.stage || "Unknown" },
    { label: "Likely Section", value: likelySection },
    { label: "Confidence", value: `${confidence}%` },
  ];

  const navItems = ["Dashboard", "Diagnosis Console", "Case History", "Analytics", "Knowledge", "Settings"];

  return (
    <div className="min-h-screen bg-gradient-to-br from-white via-sky-50 to-slate-100 text-slate-900">
      <div className="mx-auto max-w-[1700px] p-6 lg:p-8">
        <div className="grid gap-6 xl:grid-cols-[280px_1fr]">
          <aside className="rounded-[2rem] border border-slate-200 bg-white p-5 shadow-sm">
            <div className="rounded-[2rem] border border-sky-100 bg-gradient-to-br from-sky-50 to-white p-5">
              <div className="flex items-center gap-4">
                <img src={logoImage} alt="VoltOS Logo" className="h-14 w-14 object-contain" />
                <div>
                  <h1 className="text-2xl font-semibold tracking-tight">
                    Volt<span className="text-sky-600">OS</span>
                  </h1>
                  <p className="text-xs font-medium uppercase tracking-[0.25em] text-sky-500">AI Diagnostic OS</p>
                  <p className="mt-1 text-sm text-slate-500">Think in Voltage.</p>
                </div>
              </div>
            </div>

            <nav className="mt-6 space-y-2">
              {navItems.map((item) => (
                <button
                  key={item}
                  onClick={() => setSelectedNav(item)}
                  className={`w-full rounded-2xl px-4 py-3 text-left text-sm font-medium transition ${
                    item === selectedNav
                      ? "bg-sky-600 text-white shadow"
                      : "bg-slate-50 text-slate-700 hover:bg-sky-50 hover:text-sky-700"
                  }`}
                >
                  {item}
                </button>
              ))}
            </nav>

            <div className="mt-6 rounded-[2rem] border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-500">System Status</p>
              <div className="mt-4 space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <span>Input Intelligence</span>
                  <span className="rounded-full bg-emerald-100 px-3 py-1 text-emerald-700">Ready</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Fusion Engine</span>
                  <span className="rounded-full bg-emerald-100 px-3 py-1 text-emerald-700">Online</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Reply Intelligence</span>
                  <span className="rounded-full bg-sky-100 px-3 py-1 text-sky-700">Connected</span>
                </div>
              </div>
            </div>
          </aside>

          <main className="space-y-6">
            <section className="overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-sm">
              <div className="relative">
                <img src={heroImage} alt="VoltOS Hero" className="h-[220px] w-full object-cover opacity-90" />
                <div className="absolute inset-0 flex items-center bg-white/70 px-8 backdrop-blur-sm">
                  <div>
                    <div className="inline-flex rounded-full bg-sky-100 px-4 py-2 text-sm font-medium text-sky-700">
                      Connected iPhone 11 Pro diagnosis database
                    </div>
                    <h2 className="mt-4 text-4xl font-semibold tracking-tight text-slate-900 md:text-5xl">
                      Diagnosis Console
                    </h2>
                    <p className="mt-3 max-w-2xl text-base leading-7 text-slate-600">
                      Current pattern, panic keyword, boot sequence, and rail checks merged into one technician-grade workspace.
                    </p>
                  </div>
                </div>
              </div>
            </section>

            <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              {stats.map((item) => (
                <div key={item.label} className="rounded-[2rem] border border-slate-200 bg-white p-5 shadow-sm">
                  <p className="text-sm text-slate-500">{item.label}</p>
                  <p className="mt-3 text-2xl font-semibold tracking-tight">{item.value}</p>
                </div>
              ))}
            </section>

            <section className="grid gap-6 2xl:grid-cols-[360px_1fr_420px]">
              <div className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm">
                <p className="text-sm text-slate-500">Input Panel</p>
                <h3 className="mt-1 text-2xl font-semibold tracking-tight">Technician Inputs</h3>

                <div className="mt-6 space-y-4">
                  <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700">Model</label>
                    <select
                      value={model}
                      onChange={(e) => setModel(e.target.value)}
                      className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 outline-none"
                    >
                      {modelOptions.map((item) => (
                        <option key={item} value={item}>{item}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700">Current Reading (A)</label>
                    <input
                      value={current}
                      onChange={(e) => setCurrent(e.target.value)}
                      className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 outline-none"
                      placeholder="0.020"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700">Panic Keyword</label>
                    <input
                      value={panicKeyword}
                      onChange={(e) => setPanicKeyword(e.target.value)}
                      className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 outline-none"
                      placeholder="nand / cpu / soc / audio"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700">Symptom</label>
                    <textarea
                      value={symptom}
                      onChange={(e) => setSymptom(e.target.value)}
                      className="min-h-[110px] w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 outline-none"
                      placeholder="boot loop, dead, no display, restore fail"
                    />
                  </div>
                </div>

                <div className="mt-6 rounded-[2rem] bg-sky-50 p-4 ring-1 ring-sky-100">
                  <p className="text-xs uppercase tracking-[0.2em] text-sky-600">Engine Summary</p>
                  <div className="mt-3 space-y-2 text-sm text-slate-700">
                    <p><span className="font-semibold">Current Match:</span> {currentHit?.classification || 'No clear match'}</p>
                    <p><span className="font-semibold">Panic Match:</span> {panicHit?.section || 'No panic keyword match'}</p>
                    <p><span className="font-semibold">Symptom:</span> {symptom}</p>
                  </div>
                </div>
              </div>

              <div className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-slate-500">Boot Progression</p>
                    <h3 className="mt-1 text-2xl font-semibold tracking-tight">Rail Sequence Visual</h3>
                  </div>
                  <span className="rounded-full bg-sky-100 px-3 py-2 text-sm font-medium text-sky-700">
                    Active stage: {currentHit?.stage || 'Unknown'}
                  </span>
                </div>

                <div className="mt-6 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {bootSequence.map((rail, index) => {
                    const isLikely = likelyRails.includes(rail);
                    const isReached = activeStageIndex >= 0 ? index <= activeStageIndex : false;
                    return (
                      <div
                        key={rail}
                        className={`rounded-2xl border p-4 transition ${
                          isLikely
                            ? 'border-sky-300 bg-sky-50 ring-2 ring-sky-200'
                            : isReached
                            ? 'border-emerald-200 bg-emerald-50'
                            : 'border-slate-200 bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Step {index + 1}</span>
                          <span className={`rounded-full px-2 py-1 text-[11px] font-medium ${
                            isLikely
                              ? 'bg-sky-200 text-sky-700'
                              : isReached
                              ? 'bg-emerald-200 text-emerald-700'
                              : 'bg-slate-200 text-slate-600'
                          }`}>
                            {isLikely ? 'Check' : isReached ? 'Reached' : 'Next'}
                          </span>
                        </div>
                        <p className="mt-3 text-sm font-semibold text-slate-900">{rail}</p>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm">
                <p className="text-sm text-slate-500">AI Diagnosis</p>
                <h3 className="mt-1 text-2xl font-semibold tracking-tight">Repair Output</h3>

                <div className="mt-6 rounded-[2rem] bg-gradient-to-br from-sky-600 via-blue-700 to-slate-900 p-5 text-white">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-sky-100">Merged Result</span>
                    <span className="rounded-full bg-white/15 px-3 py-1 text-xs">{confidence}% confidence</span>
                  </div>
                  <div className="mt-5 space-y-4">
                    <div className="rounded-2xl bg-white/10 p-4">
                      <p className="text-sm text-sky-100">Likely Section</p>
                      <p className="mt-1 text-xl font-semibold">{likelySection}</p>
                    </div>
                    <div className="rounded-2xl bg-white/10 p-4">
                      <p className="text-sm text-sky-100">Primary Rails</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {likelyRails.map((rail) => (
                          <span key={rail} className="rounded-full bg-white/15 px-3 py-1 text-xs font-medium">
                            {rail}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-6 rounded-[2rem] border border-slate-200 bg-slate-50 p-5">
                  <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Step-by-step check order</p>
                  <div className="mt-4 space-y-3">
                    {likelyChecks.map((step, index) => (
                      <div key={step} className="flex items-start gap-3 rounded-2xl bg-white p-3 ring-1 ring-slate-200">
                        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-sky-100 text-sm font-semibold text-sky-700">
                          {index + 1}
                        </div>
                        <p className="text-sm leading-6 text-slate-700">{step}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-6 rounded-[2rem] border border-slate-200 bg-white p-5">
                  <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Technician Reply Preview</p>
                  <div className="mt-4 rounded-2xl bg-slate-50 p-4 text-sm leading-7 text-slate-700 ring-1 ring-slate-200">
                    <p><span className="font-semibold">Model:</span> {model}</p>
                    <p><span className="font-semibold">Likely section:</span> {likelySection}</p>
                    <p><span className="font-semibold">Likely rails:</span> {likelyRails.join(', ')}</p>
                    <p><span className="font-semibold">Confidence:</span> {confidence}%</p>
                    <div className="mt-3">
                      <p className="font-semibold">Next check:</p>
                      <ul className="mt-2 list-disc pl-5">
                        {likelyChecks.slice(0, 4).map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </main>
        </div>
      </div>
    </div>
  );
}
