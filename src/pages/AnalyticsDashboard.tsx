import React, { useMemo } from "react";
import { getCases, SavedCase } from "../services/storage/caseHistory";
import { assetUrl } from "../lib/assets";

type CountItem = {
  label: string;
  count: number;
};

function toCountMap(values: string[]): CountItem[] {
  const map = new Map<string, number>();

  for (const value of values) {
    const key = value?.trim() || "Unknown";
    map.set(key, (map.get(key) || 0) + 1);
  }

  return Array.from(map.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count);
}

function averageConfidence(cases: SavedCase[]): number {
  if (!cases.length) return 0;
  const total = cases.reduce((sum, item) => sum + Number(item.confidence || 0), 0);
  return Math.round(total / cases.length);
}

function recentTrend(cases: SavedCase[]): CountItem[] {
  const byDay = new Map<string, number>();

  for (const item of cases) {
    const day = new Date(item.timestamp).toLocaleDateString();
    byDay.set(day, (byDay.get(day) || 0) + 1);
  }

  return Array.from(byDay.entries())
    .map(([label, count]) => ({ label, count }))
    .slice(-7);
}

function topRails(cases: SavedCase[]): CountItem[] {
  const rails = cases.flatMap((c) => c.rails || []);
  return toCountMap(rails).slice(0, 8);
}

function confidenceBuckets(cases: SavedCase[]): CountItem[] {
  const buckets = [
    { label: "0-39%", count: 0 },
    { label: "40-59%", count: 0 },
    { label: "60-79%", count: 0 },
    { label: "80-100%", count: 0 },
  ];

  for (const item of cases) {
    const value = Number(item.confidence || 0);

    if (value < 40) buckets[0].count += 1;
    else if (value < 60) buckets[1].count += 1;
    else if (value < 80) buckets[2].count += 1;
    else buckets[3].count += 1;
  }

  return buckets;
}

function sectionShareData(items: CountItem[]) {
  const total = items.reduce((sum, item) => sum + item.count, 0);
  let offset = 0;

  return items.slice(0, 5).map((item) => {
    const value = total ? (item.count / total) * 100 : 0;
    const entry = {
      ...item,
      value,
      offset,
    };
    offset += value;
    return entry;
  });
}

function polarToCartesian(
  centerX: number,
  centerY: number,
  radius: number,
  angleInDegrees: number
) {
  const angleInRadians = ((angleInDegrees - 90) * Math.PI) / 180.0;
  return {
    x: centerX + radius * Math.cos(angleInRadians),
    y: centerY + radius * Math.sin(angleInRadians),
  };
}

function describeArc(
  x: number,
  y: number,
  radius: number,
  startAngle: number,
  endAngle: number
) {
  const start = polarToCartesian(x, y, radius, endAngle);
  const end = polarToCartesian(x, y, radius, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";

  return [
    "M",
    start.x,
    start.y,
    "A",
    radius,
    radius,
    0,
    largeArcFlag,
    0,
    end.x,
    end.y,
  ].join(" ");
}

const sectionColors = [
  "#0ea5e9",
  "#2563eb",
  "#7c3aed",
  "#14b8a6",
  "#f59e0b",
];

export default function AnalyticsDashboard() {
  const heroImage = assetUrl("hero.png");
  const cases = useMemo(() => getCases(), []);

  const sectionStats = useMemo(
    () => toCountMap(cases.map((c) => c.section)).slice(0, 6),
    [cases]
  );

  const modelStats = useMemo(
    () => toCountMap(cases.map((c) => c.model)).slice(0, 6),
    [cases]
  );

  const railStats = useMemo(() => topRails(cases), [cases]);
  const trendStats = useMemo(() => recentTrend(cases), [cases]);
  const avgConfidence = useMemo(() => averageConfidence(cases), [cases]);
  const confidenceStats = useMemo(() => confidenceBuckets(cases), [cases]);
  const pieData = useMemo(() => sectionShareData(sectionStats), [sectionStats]);

  const maxTrend = Math.max(...trendStats.map((t) => t.count), 1);
  const maxConfidenceBucket = Math.max(...confidenceStats.map((t) => t.count), 1);

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="relative">
          <img
            src={heroImage}
            alt="VoltOS Analytics"
            className="h-[220px] w-full object-cover opacity-20"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-white via-white/90 to-white/60" />
          <div className="absolute inset-0 p-6 md:p-8">
            <p className="text-sm text-slate-500">Analytics Overview</p>
            <h2 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900 md:text-4xl">
              VoltOS Analytics Dashboard
            </h2>
            <p className="mt-3 max-w-3xl text-base leading-7 text-slate-600">
              Pro-level insights for fault distribution, rail frequency, confidence
              spread, and recent diagnosis trends from saved case history.
            </p>
          </div>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Total Cases", value: `${cases.length}` },
          { label: "Average Confidence", value: `${avgConfidence}%` },
          { label: "Top Section", value: sectionStats[0]?.label || "No Data" },
          { label: "Top Model", value: modelStats[0]?.label || "No Data" },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <p className="text-sm text-slate-500">{item.label}</p>
            <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900">
              {item.value}
            </p>
          </div>
        ))}
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-sm text-slate-500">Most Common Fault Areas</p>
          <h3 className="mt-1 text-2xl font-semibold tracking-tight">
            Section Distribution
          </h3>

          <div className="mt-6 grid gap-6 lg:grid-cols-[260px_1fr]">
            <div className="flex items-center justify-center rounded-3xl bg-slate-50 p-6">
              {pieData.length ? (
                <div className="relative h-56 w-56">
                  <svg viewBox="0 0 220 220" className="h-full w-full">
                    <circle
                      cx="110"
                      cy="110"
                      r="70"
                      fill="none"
                      stroke="#e2e8f0"
                      strokeWidth="22"
                    />
                    {pieData.map((item, index) => {
                      const start = (item.offset / 100) * 360;
                      const end = ((item.offset + item.value) / 100) * 360;

                      return (
                        <path
                          key={item.label}
                          d={describeArc(110, 110, 70, start, end)}
                          fill="none"
                          stroke={sectionColors[index % sectionColors.length]}
                          strokeWidth="22"
                          strokeLinecap="round"
                        />
                      );
                    })}
                  </svg>

                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <p className="text-xs uppercase tracking-[0.2em] text-slate-500">
                      Sections
                    </p>
                    <p className="mt-2 text-3xl font-semibold text-slate-900">
                      {cases.length}
                    </p>
                    <p className="text-sm text-slate-500">saved cases</p>
                  </div>
                </div>
              ) : (
                <div className="flex h-56 w-56 items-center justify-center rounded-full border border-dashed border-slate-300 text-sm text-slate-500">
                  No chart data
                </div>
              )}
            </div>

            <div className="space-y-4">
              {sectionStats.length ? (
                sectionStats.map((item, index) => (
                  <div key={item.label}>
                    <div className="mb-2 flex items-center justify-between text-sm">
                      <div className="flex items-center gap-3">
                        <span
                          className="inline-block h-3 w-3 rounded-full"
                          style={{
                            backgroundColor:
                              sectionColors[index % sectionColors.length],
                          }}
                        />
                        <span className="font-medium text-slate-700">
                          {item.label}
                        </span>
                      </div>
                      <span className="text-slate-500">{item.count}</span>
                    </div>
                    <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${(item.count / Math.max(sectionStats[0].count, 1)) * 100}%`,
                          backgroundColor:
                            sectionColors[index % sectionColors.length],
                        }}
                      />
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-sm text-slate-500">No cases saved yet.</p>
              )}
            </div>
          </div>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-sm text-slate-500">Confidence Spread</p>
          <h3 className="mt-1 text-2xl font-semibold tracking-tight">
            Confidence Distribution
          </h3>

          <div className="mt-6 flex h-72 items-end gap-4 rounded-3xl bg-slate-50 p-6">
            {confidenceStats.map((item) => (
              <div
                key={item.label}
                className="flex flex-1 flex-col items-center justify-end gap-3"
              >
                <div
                  className="w-full rounded-t-2xl bg-sky-600"
                  style={{
                    height: `${Math.max((item.count / maxConfidenceBucket) * 190, 12)}px`,
                  }}
                />
                <div className="text-center">
                  <p className="text-xs font-medium text-slate-700">
                    {item.label}
                  </p>
                  <p className="text-xs text-slate-500">{item.count}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-sm text-slate-500">Recent Activity</p>
          <h3 className="mt-1 text-2xl font-semibold tracking-tight">
            Last 7 Days Trend
          </h3>

          <div className="mt-6 flex h-72 items-end gap-4 rounded-3xl bg-slate-50 p-6">
            {trendStats.length ? (
              trendStats.map((item) => (
                <div
                  key={item.label}
                  className="flex flex-1 flex-col items-center justify-end gap-3"
                >
                  <div
                    className="w-full rounded-t-2xl bg-sky-600"
                    style={{
                      height: `${Math.max((item.count / maxTrend) * 190, 12)}px`,
                    }}
                  />
                  <div className="text-center">
                    <p className="text-xs font-medium text-slate-700">
                      {item.label}
                    </p>
                    <p className="text-xs text-slate-500">{item.count}</p>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-500">
                No recent case trend available.
              </p>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-500">Most Affected Rails</p>
            <h3 className="mt-1 text-2xl font-semibold tracking-tight">
              Rail Frequency
            </h3>

            <div className="mt-6 grid gap-3">
              {railStats.length ? (
                railStats.map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {item.label}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Appeared in diagnosis output
                      </p>
                    </div>
                    <span className="rounded-full bg-sky-100 px-3 py-1 text-sm font-medium text-sky-700">
                      {item.count}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-sm text-slate-500">
                  No rail data available yet.
                </p>
              )}
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-500">Device Mix</p>
            <h3 className="mt-1 text-2xl font-semibold tracking-tight">
              Top Models
            </h3>

            <div className="mt-6 space-y-4">
              {modelStats.length ? (
                modelStats.map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200"
                  >
                    <span className="font-medium text-slate-800">
                      {item.label}
                    </span>
                    <span className="rounded-full bg-sky-100 px-3 py-1 text-sm font-medium text-sky-700">
                      {item.count}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-sm text-slate-500">
                  No model data available yet.
                </p>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
