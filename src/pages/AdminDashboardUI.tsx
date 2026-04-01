import React, { useEffect, useMemo, useState } from "react";
import { getApiBaseUrl } from "../api/backendClient";
import { getChatMessages, getChats, sendManualReply, type ChatMessage, type ChatSummary } from "../api/chatApi";
import { runDiagnosis } from "../api/diagnosisApi";
import { assetUrl } from "../lib/assets";

type NavItem = "Dashboard" | "Diagnosis Console" | "Live Chats" | "Analytics" | "Settings";
type Props = { token: string; user?: { email?: string; role?: string } | null; onLogout: () => Promise<void> | void };
type DiagnosisView = { confidence: number; section: string; rails: string[]; checks: string[]; replyText: string; primary: string; secondary: string };

const navItems: NavItem[] = ["Dashboard", "Diagnosis Console", "Live Chats", "Analytics", "Settings"];
const modelOptions = ["iPhone 16 Pro Max", "iPhone 16 Pro", "iPhone 15 Pro Max", "iPhone 15 Pro", "iPhone 15", "iPhone 14 Pro Max", "iPhone 14 Pro", "iPhone 14 Plus", "iPhone 14", "iPhone 13 Pro Max", "iPhone 13 Pro", "iPhone 13", "iPhone 12 Pro Max", "iPhone 12 Pro", "iPhone 12", "iPhone 11 Pro Max", "iPhone 11 Pro", "iPhone 11", "iPhone SE 3rd Gen", "iPhone SE 2nd Gen", "iPhone XS Max", "iPhone XS", "iPhone XR", "iPhone X", "iPhone 8 Plus", "iPhone 8", "iPhone 7 Plus", "iPhone 7"];
const bootSequence = ["PP_VDD_MAIN", "PP1V8_ALWAYS", "PMU_CLK32K", "PMU_TO_AP_BUTTON_POWER_KEY_L", "PMU_TO_SYSTEM_COLD_RESET_L", "SYSTEM_ALIVE", "PP1V8_S4", "PP1V2_S4", "PP1V0_S4", "PP1V8_S2", "PP1V1_S2", "PP1V2_S2", "PP0V7_VDD_LOW_S2", "PP_SOC_S1", "PP_CPU_ECORE", "PP_CPU_PCORE", "PP_GPU", "PP2V63_NAND", "PP0V9_NAND", "PP1V2_IO_NAND", "PP3V0_DISPLAY", "PP_DISP_S1"];

function fallbackDiagnosis(): DiagnosisView {
  return {
    confidence: 0,
    section: "Need More Data",
    rails: [],
    checks: ["Confirm model", "Confirm current reading", "Confirm symptom", "Add panic or restore clue"],
    replyText: "Model: Unknown Model\nLikely Section: Need More Data\nConfidence: 0%\n\nPossible Causes:\n- Missing data, confidence kept low\n\nNext Checks:\n- Confirm model\n- Confirm current reading",
    primary: "pending",
    secondary: "pending",
  };
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

function countBy(values: string[]) {
  const map = new Map<string, number>();
  for (const value of values) map.set(value || "Unknown", (map.get(value || "Unknown") || 0) + 1);
  return Array.from(map.entries()).map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count);
}

function cleanStatValue(label: string, value: string) {
  return label === "Backend" ? value.replace(/^https?:\/\//, "") : value;
}

export default function AdminDashboardUI({ token, user, onLogout }: Props) {
  const heroImage = assetUrl("hero.png");
  const logoImage = assetUrl("logo.png");
  const [nav, setNav] = useState<NavItem>("Dashboard");
  const [model, setModel] = useState("iPhone 11 Pro");
  const [current, setCurrent] = useState("0.020");
  const [panicText, setPanicText] = useState("nand");
  const [restoreText, setRestoreText] = useState("");
  const [symptom, setSymptom] = useState("Boot loop / restart");
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState("");
  const [copyState, setCopyState] = useState("");
  const [diagnosis, setDiagnosis] = useState<DiagnosisView>(fallbackDiagnosis());
  const [replyDraft, setReplyDraft] = useState(fallbackDiagnosis().replyText);
  const [chats, setChats] = useState<ChatSummary[]>([]);
  const [selectedChatId, setSelectedChatId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingChats, setLoadingChats] = useState(true);
  const [sendingReply, setSendingReply] = useState(false);
  const [search, setSearch] = useState("");

  async function refreshChats(preserveSelected = true) {
    setLoadingChats(true);
    const response = await getChats(token);
    const nextChats = response.chats || [];
    setChats(nextChats);
    const nextId = preserveSelected ? selectedChatId ?? nextChats[0]?.id ?? null : nextChats[0]?.id ?? null;
    setSelectedChatId(nextId);
    setLoadingChats(false);
  }

  async function refreshMessages(chatId: number | null) {
    if (!chatId) return setMessages([]);
    const response = await getChatMessages(token, chatId);
    const nextMessages = response.messages || [];
    setMessages(nextMessages);
    const latestOutbound = [...nextMessages].reverse().find((item) => item.direction === "outbound");
    if (latestOutbound?.body) setReplyDraft(latestOutbound.body);
  }

  useEffect(() => { refreshChats(false); }, [token]);
  useEffect(() => { refreshMessages(selectedChatId); }, [selectedChatId]);

  // Auto-refresh: poll chats every 5s, messages every 5s
  useEffect(() => {
    const chatInterval = setInterval(() => { refreshChats(true); }, 5000);
    return () => clearInterval(chatInterval);
  }, [token, selectedChatId]);
  useEffect(() => {
    if (!selectedChatId) return;
    const msgInterval = setInterval(() => { refreshMessages(selectedChatId); }, 5000);
    return () => clearInterval(msgInterval);
  }, [selectedChatId]);

  const filteredChats = useMemo(() => chats.filter((chat) => [chat.phoneNumber, chat.technicianName, chat.lastModelDetected, chat.lastIssueDetected, chat.lastMessagePreview].join(" ").toLowerCase().includes(search.toLowerCase())), [chats, search]);
  const sectionStats = useMemo(() => countBy(chats.map((chat) => chat.lastModelDetected || "Unknown")), [chats]);
  const avgMessages = useMemo(() => (chats.length ? Math.round(messages.length / Math.max(chats.length, 1)) : 0), [chats.length, messages.length]);
  const activeStageIndex = useMemo(() => bootSequence.findIndex((rail) => diagnosis.rails.includes(rail)), [diagnosis.rails]);
  const selectedChat = chats.find((chat) => chat.id === selectedChatId) || null;

  async function handleRunDiagnosis() {
    setRunning(true);
    setStatus("");
    setCopyState("");
    try {
      const result = await runDiagnosis({ token, model, current, panicKeyword: panicText, symptom, restoreText });
      const rails = result?.fusion?.finalRails || result?.fault?.rails || [];
      const nextDiagnosis: DiagnosisView = {
        confidence: Number(result?.confidence || 0),
        section: result?.fusion?.finalSection || result?.fault?.section || "Need More Data",
        rails,
        checks: rails.length ? rails.slice(0, 5).map((rail) => `Check ${rail}`) : fallbackDiagnosis().checks,
        replyText: result?.replyText || fallbackDiagnosis().replyText,
        primary: result?.fault?.source || "unknown",
        secondary: result?.fusion?.finalSection || "none",
      };
      setDiagnosis(nextDiagnosis);
      setReplyDraft(nextDiagnosis.replyText);
      setStatus(`Diagnosis complete: ${nextDiagnosis.section} (${nextDiagnosis.confidence}%).`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Diagnosis failed.");
    } finally {
      setRunning(false);
    }
  }

  async function handleSendManualReply() {
    if (!selectedChatId || !replyDraft.trim()) return;
    setSendingReply(true);
    setStatus("");
    try {
      await sendManualReply(token, selectedChatId, replyDraft.trim());
      await refreshMessages(selectedChatId);
      await refreshChats();
      setStatus("Manual reply sent and stored.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Manual reply failed.");
    } finally {
      setSendingReply(false);
    }
  }

  async function copyReply() {
    try {
      await navigator.clipboard.writeText(replyDraft);
      setCopyState("Reply copied.");
    } catch {
      setCopyState("Copy failed.");
    }
  }

  const stats = [
    { label: "Live Chats", value: `${chats.length}` },
    { label: "Backend", value: getApiBaseUrl() },
    { label: "Selected Chat", value: selectedChat?.phoneNumber || "None" },
    { label: "Loaded Messages", value: `${messages.length}` },
  ];

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_#f8fbff_0%,_#f1f5f9_48%,_#e8eef8_100%)] text-slate-900">
      <div className="mx-auto max-w-[1680px] p-5 lg:p-6">
        <div className="grid gap-5 xl:grid-cols-[272px_minmax(0,1fr)]">
          <aside className="sticky top-5 h-fit rounded-[28px] border border-sky-100/80 bg-white/92 p-5 shadow-[0_20px_50px_rgba(15,23,42,0.08)] backdrop-blur">
            <div className="rounded-[26px] border border-sky-100 bg-gradient-to-br from-sky-50 via-white to-slate-50 p-5">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-100/80">
                  <img src={logoImage} alt="VoltOS Logo" className="h-10 w-10 object-contain" />
                </div>
                <div>
                  <h1 className="text-[2rem] font-semibold tracking-tight">Volt<span className="text-sky-600">OS</span></h1>
                  <p className="text-[11px] font-medium uppercase tracking-[0.34em] text-sky-500">WhatsApp Support OS</p>
                  <p className="mt-1 text-sm text-slate-500">Think in Voltage.</p>
                </div>
              </div>
            </div>

            <nav className="mt-5 space-y-2">
              {navItems.map((item) => (
                <button key={item} onClick={() => setNav(item)} className={`w-full rounded-2xl px-4 py-3 text-left text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 ${item === nav ? "bg-sky-600 text-white shadow-[0_14px_24px_rgba(2,132,199,0.22)]" : "bg-slate-50 text-slate-700 hover:bg-sky-50 hover:text-sky-700"}`}>
                  {item}
                </button>
              ))}
            </nav>

            <div className="mt-5 rounded-[26px] border border-slate-200 bg-slate-50 p-4 text-sm">
              <div className="flex items-center justify-between"><span>Auth</span><span className="rounded-full bg-emerald-100 px-3 py-1 text-emerald-700">API Token</span></div>
              <div className="mt-3 flex items-center justify-between"><span>Backend</span><span className="rounded-full bg-emerald-100 px-3 py-1 text-emerald-700">Connected</span></div>
              <div className="mt-3 flex items-center justify-between"><span>Chats</span><span className="rounded-full bg-sky-100 px-3 py-1 text-sky-700">{chats.length}</span></div>
            </div>

            <button onClick={() => onLogout()} className="mt-5 w-full rounded-2xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white shadow-[0_18px_28px_rgba(15,23,42,0.14)]">Logout</button>
          </aside>

          <main className="min-w-0 space-y-5">
            <section className="overflow-hidden rounded-[30px] border border-sky-100/80 bg-white shadow-[0_18px_42px_rgba(15,23,42,0.06)]">
              <div className="relative">
                <img src={heroImage} alt="VoltOS Hero" className="h-[200px] w-full object-cover object-[center_38%] opacity-90" />
                <div className="absolute inset-0 bg-[linear-gradient(100deg,rgba(255,255,255,0.93)_0%,rgba(255,255,255,0.88)_54%,rgba(255,255,255,0.70)_100%)] backdrop-blur-[3px]" />
                <div className="absolute inset-0 p-7 lg:p-8">
                  <div className="inline-flex rounded-full bg-sky-100 px-4 py-2 text-sm font-medium text-sky-700">Backend-connected dashboard</div>
                  <h2 className="mt-4 text-4xl font-semibold tracking-tight text-slate-900 lg:text-5xl">{nav}</h2>
                  <p className="mt-3 max-w-3xl text-base leading-7 text-slate-600">Live chats, diagnosis, and manual replies are now wired to the Express backend APIs instead of local-only storage.</p>
                </div>
              </div>
            </section>

            <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              {stats.map((item) => (
                <div key={item.label} className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-[0_16px_36px_rgba(15,23,42,0.05)]">
                  <p className="text-sm text-slate-500">{item.label}</p>
                  <p className={`mt-3 font-semibold tracking-tight text-slate-900 ${item.label === "Backend" ? "break-all font-mono text-[1.1rem] leading-8" : item.label === "Selected Chat" ? "break-all text-[2rem] leading-tight" : "text-[2rem]"}`}>{cleanStatValue(item.label, item.value)}</p>
                </div>
              ))}
            </section>

            {nav === "Dashboard" ? (
              <section className="grid gap-6 xl:grid-cols-[1fr_360px]">
                <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="flex items-center justify-between">
                    <h3 className="text-2xl font-semibold tracking-tight">Recent Live Chats</h3>
                    <button onClick={() => setNav("Live Chats")} className="rounded-2xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white">Open Chats</button>
                  </div>
                  <div className="mt-6 space-y-4">
                    {chats.slice(0, 6).map((chat) => (
                      <button key={chat.id} onClick={() => { setSelectedChatId(chat.id); setNav("Live Chats"); }} className="w-full rounded-3xl border border-slate-200 bg-slate-50 p-4 text-left transition hover:border-sky-200 hover:bg-sky-50/60">
                        <div className="flex items-center justify-between gap-4">
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900">{chat.technicianName || chat.phoneNumber}</p>
                            <p className="mt-1 line-clamp-2 text-sm text-slate-500">{chat.lastMessagePreview || "No preview"}</p>
                          </div>
                          <div className="text-right text-xs text-slate-500">{formatDate(chat.updatedAt)}</div>
                        </div>
                      </button>
                    ))}
                    {!chats.length && !loadingChats ? <p className="text-sm text-slate-500">No live chats yet.</p> : null}
                  </div>
                </div>

                <div className="space-y-6">
                  <div className="rounded-3xl bg-gradient-to-br from-sky-600 via-blue-700 to-slate-900 p-6 text-white shadow-sm">
                    <p className="text-sm text-sky-100">Latest Diagnosis</p>
                    <p className="mt-4 text-lg">Primary: {diagnosis.primary}</p>
                    <p className="mt-2 text-sm text-sky-100">Secondary: {diagnosis.secondary}</p>
                    <p className="mt-4 text-4xl font-semibold">{diagnosis.confidence}%</p>
                    <p className="mt-2 text-sm text-sky-100">{diagnosis.section}</p>
                  </div>
                  <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                    <h3 className="text-2xl font-semibold tracking-tight">Top Models</h3>
                    <div className="mt-5 space-y-3">
                      {sectionStats.slice(0, 6).map((item) => (
                        <div key={item.label} className="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200">
                          <div className="flex items-center justify-between"><span>{item.label}</span><span className="rounded-full bg-sky-100 px-3 py-1 text-sm text-sky-700">{item.count}</span></div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </section>
            ) : null}

            {nav === "Diagnosis Console" ? (
              <section className="grid gap-6 2xl:grid-cols-[360px_1fr_420px]">
                <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h3 className="text-2xl font-semibold tracking-tight">Technician Inputs</h3>
                  <div className="mt-6 space-y-4">
                    <select value={model} onChange={(e) => setModel(e.target.value)} className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 outline-none transition focus:border-sky-300 focus:bg-white focus:ring-4 focus:ring-sky-100">{modelOptions.map((item) => <option key={item}>{item}</option>)}</select>
                    <input value={current} onChange={(e) => setCurrent(e.target.value)} className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 outline-none transition focus:border-sky-300 focus:bg-white focus:ring-4 focus:ring-sky-100" placeholder="Current reading" />
                    <input value={panicText} onChange={(e) => setPanicText(e.target.value)} className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 outline-none transition focus:border-sky-300 focus:bg-white focus:ring-4 focus:ring-sky-100" placeholder="Panic keyword" />
                    <input value={restoreText} onChange={(e) => setRestoreText(e.target.value)} className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 outline-none transition focus:border-sky-300 focus:bg-white focus:ring-4 focus:ring-sky-100" placeholder="Restore clue" />
                    <textarea value={symptom} onChange={(e) => setSymptom(e.target.value)} className="min-h-[120px] w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 outline-none transition focus:border-sky-300 focus:bg-white focus:ring-4 focus:ring-sky-100" placeholder="Symptom" />
                  </div>
                  <button onClick={handleRunDiagnosis} disabled={running} className="mt-6 w-full rounded-2xl bg-sky-600 px-4 py-3 text-sm font-semibold text-white disabled:opacity-60">{running ? "Running..." : "Run Diagnosis"}</button>
                  {status ? <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">{status}</div> : null}
                </div>

                <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h3 className="text-2xl font-semibold tracking-tight">Rail Sequence Visual</h3>
                  <div className="mt-6 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                    {bootSequence.map((rail, index) => {
                      const isLikely = diagnosis.rails.includes(rail);
                      const isReached = activeStageIndex >= 0 ? index <= activeStageIndex : false;
                      return (
                        <div key={rail} className={`rounded-2xl border p-4 ${isLikely ? "border-sky-300 bg-sky-50 ring-2 ring-sky-200" : isReached ? "border-emerald-200 bg-emerald-50" : "border-slate-200 bg-slate-50"}`}>
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Step {index + 1}</span>
                            <span className={`rounded-full px-2 py-1 text-[11px] font-medium ${isLikely ? "bg-sky-200 text-sky-700" : isReached ? "bg-emerald-200 text-emerald-700" : "bg-slate-200 text-slate-600"}`}>{isLikely ? "Check" : isReached ? "Reached" : "Next"}</span>
                          </div>
                          <p className="mt-3 text-sm font-semibold text-slate-900">{rail}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="rounded-3xl bg-gradient-to-br from-sky-600 via-blue-700 to-slate-900 p-5 text-white">
                    <p className="text-sm text-sky-100">Primary: {diagnosis.primary}</p>
                    <p className="mt-2 text-sm text-sky-100">Secondary: {diagnosis.secondary}</p>
                    <p className="mt-4 text-2xl font-semibold">{diagnosis.section}</p>
                    <p className="mt-2 text-sm text-sky-100">{diagnosis.confidence}% confidence</p>
                  </div>
                  <div className="mt-6 rounded-3xl border border-slate-200 bg-slate-50 p-5">
                    <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Next Checks</p>
                    <div className="mt-4 space-y-3">
                      {diagnosis.checks.map((step, index) => (
                        <div key={`${step}-${index}`} className="flex items-start gap-3 rounded-2xl bg-white p-3 ring-1 ring-slate-200">
                          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-sky-100 text-sm font-semibold text-sky-700">{index + 1}</div>
                          <p className="text-sm leading-6 text-slate-700">{step}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="mt-6 rounded-3xl border border-slate-200 bg-white p-5">
                    <div className="flex items-center justify-between">
                      <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Reply Preview</p>
                      <button onClick={copyReply} className="rounded-xl bg-sky-100 px-3 py-2 text-xs font-semibold text-sky-700">Copy</button>
                    </div>
                    <textarea value={replyDraft} onChange={(e) => setReplyDraft(e.target.value)} className="mt-4 min-h-[280px] w-full rounded-2xl bg-slate-50 p-4 text-sm leading-7 text-slate-700 ring-1 ring-slate-200 outline-none" />
                    {copyState ? <p className="mt-3 text-sm text-slate-500">{copyState}</p> : null}
                  </div>
                </div>
              </section>
            ) : null}

            {nav === "Live Chats" ? (
              <section className="grid gap-6 xl:grid-cols-[360px_1fr]">
                <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                  <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search phone, technician, preview" className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 outline-none transition focus:border-sky-300 focus:bg-white focus:ring-4 focus:ring-sky-100" />
                  <div className="mt-6 space-y-3">
                    {filteredChats.map((chat) => (
                      <button key={chat.id} onClick={() => setSelectedChatId(chat.id)} className={`w-full rounded-3xl border p-4 text-left transition ${selectedChatId === chat.id ? "border-sky-300 bg-sky-50" : "border-slate-200 bg-slate-50 hover:border-sky-200 hover:bg-sky-50/60"}`}>
                        <p className="font-semibold text-slate-900">{chat.technicianName || chat.phoneNumber}</p>
                        <p className="mt-1 text-xs text-slate-500">{chat.phoneNumber}</p>
                        <p className="mt-3 line-clamp-3 text-sm text-slate-600">{chat.lastMessagePreview || "No preview"}</p>
                        <p className="mt-3 text-xs text-slate-500">{formatDate(chat.updatedAt)}</p>
                      </button>
                    ))}
                    {!filteredChats.length && !loadingChats ? <p className="text-sm text-slate-500">No chats found.</p> : null}
                  </div>
                </div>

                <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <h3 className="break-all text-2xl font-semibold tracking-tight">{selectedChat?.technicianName || selectedChat?.phoneNumber || "Select a chat"}</h3>
                      <p className="mt-1 text-sm text-slate-500">{selectedChat?.lastModelDetected || "No model detected yet"}</p>
                    </div>
                    <div className="text-right text-sm text-slate-500">{selectedChat ? formatDate(selectedChat.updatedAt) : ""}</div>
                  </div>

                  <div className="mt-6 max-h-[520px] space-y-4 overflow-auto rounded-3xl bg-slate-50 p-4">
                    {messages.map((message) => (
                      <div key={message.id} className={`max-w-[85%] rounded-3xl p-4 text-sm leading-6 ${message.direction === "outbound" ? "ml-auto bg-sky-600 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200"}`}>
                        <p className="text-xs opacity-80">{message.direction.toUpperCase()} • {message.messageType}</p>
                        <p className="mt-2 whitespace-pre-wrap">{message.body || message.imageText || "No body"}</p>
                        <p className="mt-2 text-[11px] opacity-70">{formatDate(message.createdAt)}</p>
                      </div>
                    ))}
                    {!messages.length ? <p className="text-sm text-slate-500">No messages loaded.</p> : null}
                  </div>

                  <div className="mt-6 rounded-3xl border border-slate-200 bg-white p-5">
                    <div className="flex items-center justify-between">
                      <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Manual Reply</p>
                      <button onClick={copyReply} className="rounded-xl bg-sky-100 px-3 py-2 text-xs font-semibold text-sky-700">Copy</button>
                    </div>
                    <textarea value={replyDraft} onChange={(e) => setReplyDraft(e.target.value)} className="mt-4 min-h-[180px] w-full rounded-2xl bg-slate-50 p-4 text-sm leading-7 text-slate-700 ring-1 ring-slate-200 outline-none" />
                    <div className="mt-4 flex items-center justify-between gap-4">
                      <span className="text-sm text-slate-500">{status}</span>
                      <button onClick={handleSendManualReply} disabled={!selectedChatId || sendingReply} className="rounded-2xl bg-sky-600 px-4 py-3 text-sm font-semibold text-white disabled:opacity-60">{sendingReply ? "Sending..." : "Send Reply"}</button>
                    </div>
                  </div>
                </div>
              </section>
            ) : null}

            {nav === "Analytics" ? (
              <section className="grid gap-6 xl:grid-cols-[1fr_380px]">
                <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h3 className="text-2xl font-semibold tracking-tight">Detected Models</h3>
                  <div className="mt-6 space-y-4">
                    {sectionStats.map((item) => (
                      <div key={item.label}>
                        <div className="mb-2 flex items-center justify-between text-sm"><span>{item.label}</span><span>{item.count}</span></div>
                        <div className="h-3 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-sky-600" style={{ width: `${(item.count / Math.max(sectionStats[0]?.count || 1, 1)) * 100}%` }} /></div>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="space-y-6">
                  <div className="rounded-3xl bg-gradient-to-br from-sky-600 via-blue-700 to-slate-900 p-6 text-white shadow-sm">
                    <p className="text-sm text-sky-100">Average Messages / Chat</p>
                    <p className="mt-4 text-4xl font-semibold">{avgMessages}</p>
                    <p className="mt-2 text-sm text-sky-100">Based on loaded thread and current chat count</p>
                  </div>
                  <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                    <h3 className="text-2xl font-semibold tracking-tight">Live Metrics</h3>
                    <div className="mt-5 space-y-3 text-sm text-slate-600">
                      <p>Chats loaded from backend: {chats.length}</p>
                      <p>Messages loaded in current thread: {messages.length}</p>
                      <p className="break-all">Backend base URL: <span className="font-mono text-[13px]">{getApiBaseUrl()}</span></p>
                    </div>
                  </div>
                </div>
              </section>
            ) : null}

            {nav === "Settings" ? (
              <section className="grid gap-6 xl:grid-cols-2">
                <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h3 className="text-2xl font-semibold tracking-tight">API Session</h3>
                  <div className="mt-5 space-y-3 text-sm text-slate-600">
                    <p>Email: {user?.email || "admin"}</p>
                    <p>Role: {user?.role || "admin"}</p>
                    <p>Frontend now authenticates directly against the backend API.</p>
                  </div>
                </div>
                <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h3 className="text-2xl font-semibold tracking-tight">Runtime</h3>
                  <div className="mt-5 space-y-3 text-sm leading-7 text-slate-600">
                    <p>Set <code className="rounded bg-slate-100 px-2 py-1 font-mono text-[13px] text-slate-700">VITE_API_BASE_URL</code> if your backend is not on <code className="break-all rounded bg-slate-100 px-2 py-1 font-mono text-[13px] text-slate-700">http://127.0.0.1:3001</code>.</p>
                    <p>Live chats, thread view, diagnosis, and manual reply use backend HTTP routes.</p>
                  </div>
                </div>
              </section>
            ) : null}
          </main>
        </div>
      </div>
    </div>
  );
}
