import React, { useState } from "react";
import { login } from "../api/authApi";
import { assetUrl } from "../lib/assets";

type LoginPageProps = {
  onLogin: (payload: { token: string; user?: { email?: string; role?: string } }) => void;
};

export default function LoginPage({ onLogin }: LoginPageProps) {
  const heroImage = assetUrl("hero.png");
  const logoImage = assetUrl("logo.png");

  const [email, setEmail] = useState("admin@voltos.local");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!email.trim() || !password.trim()) {
      setError("Enter email and password.");
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      const result = await login(email.trim(), password);

      if (!result?.ok || !result?.token) {
        setError(result?.error || "Login failed.");
        return;
      }

      onLogin({
        token: result.token,
        user: result.user || undefined,
      });
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : "Login failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen overflow-hidden bg-[radial-gradient(circle_at_top,_#eff6ff_0%,_#f8fbff_42%,_#eef2ff_100%)] text-slate-900">
      <div className="mx-auto flex min-h-screen w-full max-w-[1420px] items-center justify-center px-4 py-4 sm:px-6 sm:py-5 lg:px-8 lg:py-6">
        <div className="grid min-h-[620px] w-full overflow-hidden rounded-[32px] border border-sky-100/80 bg-white/92 shadow-[0_30px_80px_rgba(15,23,42,0.14)] backdrop-blur xl:grid-cols-[0.94fr_1.06fr]">
          <section className="relative hidden min-h-[620px] overflow-hidden xl:flex">
            <img
              src={heroImage}
              alt="VoltOS Hero"
              className="absolute inset-0 h-full w-full object-cover object-[76%_center] scale-[1.05]"
            />
            <div className="absolute inset-0 bg-[linear-gradient(140deg,rgba(6,36,71,0.84)_0%,rgba(29,78,216,0.54)_40%,rgba(15,23,42,0.76)_100%)]" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(125,211,252,0.22),transparent_30%),radial-gradient(circle_at_85%_20%,rgba(59,130,246,0.24),transparent_24%),radial-gradient(circle_at_bottom_left,rgba(37,99,235,0.18),transparent_34%)]" />
            <div className="absolute inset-y-0 left-0 w-[78%] bg-gradient-to-r from-slate-950/60 via-slate-950/24 to-transparent" />

            <div className="relative z-10 flex h-full w-full flex-col justify-between px-8 py-7 2xl:px-10 2xl:py-9">
              <div className="max-w-[460px]">
                <div className="inline-flex rounded-full border border-white/10 bg-white/14 px-5 py-2.5 text-sm font-medium text-white/95 backdrop-blur-md">
                  AI-Powered Motherboard Diagnostics
                </div>

                {/* ENHANCED LEFT HERO BRANDING AREA */}
                <div className="mt-12 flex items-center gap-8">
                  <div className="flex h-40 w-40 shrink-0 items-center justify-center rounded-[32px] border border-white/15 bg-white/14 p-6 shadow-[0_18px_34px_rgba(15,23,42,0.20)] backdrop-blur-md 2xl:h-48 2xl:w-48">
                    <img
                      src={logoImage}
                      alt="VoltOS Logo"
                      className="h-[7rem] w-[7rem] object-contain 2xl:h-[8rem] 2xl:w-[8rem]"
                    />
                  </div>

                  <div className="min-w-0">
                    <h1 className="text-[72px] font-semibold leading-none tracking-tight text-white 2xl:text-[80px]">
                      VoltOS
                    </h1>
                    <p className="mt-4 text-[18px] uppercase tracking-[0.42em] text-sky-100/90">
                      AI Diagnostic OS
                    </p>
                  </div>
                </div>

                <div className="mt-14">
                  <h2 className="max-w-[440px] text-[50px] font-semibold leading-[0.96] tracking-tight text-white 2xl:text-[54px]">
                    Think in Voltage.
                  </h2>
                  <p className="mt-4 max-w-[430px] text-[16px] leading-7 text-sky-50/92">
                    Offline desktop diagnosis system for current pattern analysis,
                    panic interpretation, rail sequencing, and technician-grade repair guidance.
                  </p>
                </div>
              </div>

              <div className="grid max-w-[520px] gap-3 md:grid-cols-3">
                {[
                  { label: "Mode", value: "Offline AI" },
                  { label: "Bridge", value: "Electron + API" },
                  { label: "Target", value: "Board Diagnosis" },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-[20px] border border-white/12 bg-white/10 px-4 py-3.5 backdrop-blur-md"
                  >
                    <p className="text-[11px] uppercase tracking-[0.28em] text-sky-100/80">
                      {item.label}
                    </p>
                    <p className="mt-2.5 text-[0.98rem] font-semibold leading-6 text-white">{item.value}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="flex min-h-[620px] items-center bg-white px-6 py-8 sm:px-8 lg:px-10 xl:px-12">
            <div className="mx-auto flex w-full max-w-[470px] flex-col justify-center">
              {/* ENHANCED RIGHT LOGIN TOP LOGO BADGE */}
              <div className="flex h-44 w-44 items-center justify-center rounded-[36px] border border-sky-100 bg-sky-50 p-6 shadow-[0_16px_30px_rgba(14,165,233,0.10)]">
                <img
                  src={logoImage}
                  alt="VoltOS Logo"
                  className="h-[7.5rem] w-[7.5rem] object-contain"
                />
              </div>

              <div className="mt-10">
                <h2 className="text-[3.1rem] font-semibold tracking-tight text-slate-900">
                  Admin Login
                </h2>
                <p className="mt-4 text-[17px] leading-8 text-slate-500">
                  Fault Matrix Support Control Panel
                </p>
              </div>

              <form onSubmit={handleSubmit} className="mt-10 space-y-6">
                <div className="space-y-2.5">
                  <label className="block text-sm font-medium text-slate-700">Email</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@voltos.local"
                    className="h-16 w-full rounded-[22px] border border-slate-200 bg-slate-50 px-5 text-lg text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-sky-400 focus:bg-white focus:ring-4 focus:ring-sky-100"
                  />
                </div>

                <div className="space-y-2.5">
                  <label className="block text-sm font-medium text-slate-700">Password</label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="h-16 w-full rounded-[22px] border border-slate-200 bg-slate-50 px-5 text-lg text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-sky-400 focus:bg-white focus:ring-4 focus:ring-sky-100"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex h-16 w-full items-center justify-center rounded-[22px] bg-sky-600 text-base font-semibold text-white shadow-[0_18px_32px_rgba(2,132,199,0.25)] transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? "Checking..." : "Enter VoltOS"}
                </button>
              </form>

              {error ? (
                <div className="mt-5 rounded-[22px] border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-700">
                  {error}
                </div>
              ) : null}

              <div className="mt-8 grid gap-4 sm:grid-cols-2">
                <div className="rounded-[24px] border border-slate-200 bg-slate-50 px-5 py-5">
                  <p className="text-[11px] uppercase tracking-[0.28em] text-slate-500">Access</p>
                  <p className="mt-3 text-base font-semibold text-slate-900">Protected session</p>
                </div>

                <div className="rounded-[24px] border border-slate-200 bg-slate-50 px-5 py-5">
                  <p className="text-[11px] uppercase tracking-[0.28em] text-slate-500">Engine</p>
                  <p className="mt-3 text-base font-semibold text-slate-900">
                    Offline orchestrator ready
                  </p>
                </div>
              </div>

              <p className="mt-8 text-sm text-slate-400">VoltOS - Think in Voltage.</p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
