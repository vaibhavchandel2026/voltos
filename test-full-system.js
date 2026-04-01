/**
 * VOLTOS FULL SYSTEM TEST
 * Tests all database operations, API routes, intelligence engines,
 * fusion engine, WhatsApp pipeline, and end-to-end diagnosis flow.
 *
 * Usage: node test-full-system.js
 * Requires: backend built (npm run build:server) and NOT running on port 3001
 */

const http = require("http");
const path = require("path");
const fs = require("fs");

// ─────────────────────────────────────────────
// CONFIG
// ─────────────────────────────────────────────
const PORT = 3099; // test port to avoid conflicts
const ADMIN_EMAIL = "admin@voltos.local";
const ADMIN_PASSWORD = "change-this-password";

let server;
let authToken = "";
let testConversationId = null;
let passed = 0;
let failed = 0;
let skipped = 0;
const results = [];

// ─────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────
function log(icon, msg) {
  console.log(`${icon} ${msg}`);
}

function assert(condition, label) {
  if (condition) {
    passed++;
    results.push({ status: "PASS", label });
    log("\x1b[32m  PASS\x1b[0m", label);
  } else {
    failed++;
    results.push({ status: "FAIL", label });
    log("\x1b[31m  FAIL\x1b[0m", label);
  }
}

function skip(label, reason) {
  skipped++;
  results.push({ status: "SKIP", label });
  log("\x1b[33m  SKIP\x1b[0m", `${label} (${reason})`);
}

async function req(method, path, body, headers = {}) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: "127.0.0.1",
      port: PORT,
      path,
      method,
      headers: {
        "Content-Type": "application/json",
        ...headers,
      },
    };
    const request = http.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        try {
          resolve({ status: res.statusCode, body: JSON.parse(data) });
        } catch {
          resolve({ status: res.statusCode, body: data });
        }
      });
    });
    request.on("error", reject);
    if (body) request.write(JSON.stringify(body));
    request.end();
  });
}

async function authReq(method, path, body) {
  return req(method, path, body, { Authorization: `Bearer ${authToken}` });
}

// ─────────────────────────────────────────────
// 1. DATABASE TESTS (direct module import)
// ─────────────────────────────────────────────
async function testDatabase() {
  log("\n\x1b[36m", "═══ 1. DATABASE TESTS ═══\x1b[0m");

  // Use a temp DB for tests
  const Database = require("better-sqlite3");
  const testDbPath = path.join(__dirname, "data", "voltos-test.sqlite");

  // Clean up any previous test DB
  if (fs.existsSync(testDbPath)) fs.unlinkSync(testDbPath);

  const db = new Database(testDbPath);
  db.pragma("journal_mode = WAL");
  db.pragma("synchronous = NORMAL");

  // Create schema
  db.exec(`
    CREATE TABLE IF NOT EXISTS auth_sessions (
      token TEXT PRIMARY KEY,
      email TEXT NOT NULL,
      role TEXT NOT NULL,
      created_at TEXT NOT NULL,
      last_seen_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS conversations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      phone_number TEXT NOT NULL UNIQUE,
      technician_name TEXT NOT NULL DEFAULT '',
      language TEXT NOT NULL DEFAULT 'hinglish',
      last_model_detected TEXT NOT NULL DEFAULT '',
      last_issue_detected TEXT NOT NULL DEFAULT '',
      last_message_preview TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      conversation_id INTEGER NOT NULL,
      direction TEXT NOT NULL,
      message_type TEXT NOT NULL,
      body TEXT NOT NULL,
      media_url TEXT NOT NULL DEFAULT '',
      image_text TEXT NOT NULL DEFAULT '',
      diagnosis_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL,
      FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_conversations_updated ON conversations(updated_at DESC);
  `);

  assert(fs.existsSync(testDbPath), "SQLite database file created");

  // Test: WAL mode
  const journalMode = db.pragma("journal_mode", { simple: true });
  assert(journalMode === "wal", "WAL journal mode enabled");

  // Test: Insert conversation
  const now = new Date().toISOString();
  const insertConv = db.prepare(`
    INSERT INTO conversations (phone_number, technician_name, language, last_model_detected, last_issue_detected, last_message_preview, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const conv1 = insertConv.run("919876543210", "Ravi", "hinglish", "iPhone 11 Pro", "dead board", "bhai dead hai", now, now);
  assert(conv1.changes === 1, "Insert conversation record");
  assert(typeof conv1.lastInsertRowid === "number" || typeof conv1.lastInsertRowid === "bigint", "Conversation ID generated");

  const convId = Number(conv1.lastInsertRowid);

  // Test: Unique phone constraint
  let duplicateFailed = false;
  try {
    insertConv.run("919876543210", "Ravi2", "hinglish", "", "", "", now, now);
  } catch {
    duplicateFailed = true;
  }
  assert(duplicateFailed, "Duplicate phone_number rejected (UNIQUE)");

  // Test: Insert messages (inbound + outbound)
  const insertMsg = db.prepare(`
    INSERT INTO messages (conversation_id, direction, message_type, body, media_url, image_text, diagnosis_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const msg1 = insertMsg.run(convId, "inbound", "text", "bhai iPhone 11 Pro dead hai current 0.02", "", "", "{}", now);
  assert(msg1.changes === 1, "Insert inbound message");

  const msg2 = insertMsg.run(convId, "outbound", "text", "Model: iPhone 11 Pro\nLikely Section: ALWAYS\nConfidence: 79%", "", "", '{"source":"fusion"}', now);
  assert(msg2.changes === 1, "Insert outbound message");

  // Test: Query conversation by ID
  const fetchedConv = db.prepare("SELECT * FROM conversations WHERE id = ?").get(convId);
  assert(fetchedConv && fetchedConv.phone_number === "919876543210", "Fetch conversation by ID");
  assert(fetchedConv.technician_name === "Ravi", "Technician name stored correctly");
  assert(fetchedConv.language === "hinglish", "Language stored correctly");

  // Test: Query messages by conversation
  const msgs = db.prepare("SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at DESC").all(convId);
  assert(msgs.length === 2, "Query messages by conversation ID");
  assert(msgs.some((m) => m.direction === "inbound"), "Inbound message found");
  assert(msgs.some((m) => m.direction === "outbound"), "Outbound message found");

  // Test: List all conversations
  const allConvs = db.prepare("SELECT * FROM conversations ORDER BY updated_at DESC").all();
  assert(allConvs.length >= 1, "List conversations returns data");

  // Test: Update conversation (upsert pattern)
  db.prepare("UPDATE conversations SET last_model_detected = ?, updated_at = ? WHERE phone_number = ?").run("iPhone 12", new Date().toISOString(), "919876543210");
  const updated = db.prepare("SELECT last_model_detected FROM conversations WHERE phone_number = ?").get("919876543210");
  assert(updated.last_model_detected === "iPhone 12", "Update conversation model detection");

  // Test: Auth session
  const insertSession = db.prepare("INSERT INTO auth_sessions (token, email, role, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?)");
  insertSession.run("test-token-123", "admin@voltos.local", "admin", now, now);
  const session = db.prepare("SELECT * FROM auth_sessions WHERE token = ?").get("test-token-123");
  assert(session && session.email === "admin@voltos.local", "Auth session created and retrieved");

  // Test: Delete session
  db.prepare("DELETE FROM auth_sessions WHERE token = ?").run("test-token-123");
  const deleted = db.prepare("SELECT * FROM auth_sessions WHERE token = ?").get("test-token-123");
  assert(!deleted, "Auth session deleted (logout)");

  // Test: Cascade delete (messages deleted when conversation deleted)
  const conv2 = insertConv.run("911111111111", "TestDelete", "english", "", "", "", now, now);
  const conv2Id = Number(conv2.lastInsertRowid);
  insertMsg.run(conv2Id, "inbound", "text", "test message", "", "", "{}", now);
  db.prepare("DELETE FROM conversations WHERE id = ?").run(conv2Id);
  const orphanMsgs = db.prepare("SELECT * FROM messages WHERE conversation_id = ?").all(conv2Id);
  assert(orphanMsgs.length === 0, "Cascade delete: messages removed with conversation");

  // Test: Data persists (close and reopen)
  db.close();
  const db2 = new Database(testDbPath);
  const persistCheck = db2.prepare("SELECT * FROM conversations WHERE phone_number = ?").get("919876543210");
  assert(persistCheck && persistCheck.technician_name === "Ravi", "Data persists after DB close/reopen");
  db2.close();

  // Cleanup test DB
  fs.unlinkSync(testDbPath);
}

// ─────────────────────────────────────────────
// 2. INTELLIGENCE ENGINE TESTS (direct imports)
// ─────────────────────────────────────────────
async function testIntelligenceEngines() {
  log("\n\x1b[36m", "═══ 2. INTELLIGENCE ENGINE TESTS ═══\x1b[0m");

  // We need compiled JS — import from dist-server
  const distBase = path.join(__dirname, "dist-server", "src", "services");

  // Current Pattern V2
  const { runCurrentPatternV2 } = require(path.join(distBase, "intelligence", "currentPatternV2.js"));

  const c0 = await runCurrentPatternV2({ current: 0 });
  assert(c0.found === true && c0.pattern === "no_start_or_main_missing", "Current 0A → MAIN / no_start_or_main_missing");
  assert(c0.likelyStages[0] === "MAIN", "Current 0A → stage MAIN");
  assert(c0.confidence === 72, "Current 0A → confidence 72%");

  const c1 = await runCurrentPatternV2({ current: 0.015 });
  assert(c1.found === true && c1.pattern === "always_domain_stall", "Current 0.015A → ALWAYS domain stall");
  assert(c1.likelyStages[0] === "ALWAYS", "Current 0.015A → stage ALWAYS");
  assert(c1.confidence === 79, "Current 0.015A → confidence 79%");

  const c2 = await runCurrentPatternV2({ current: 0.04 });
  assert(c2.found === true && c2.pattern === "s4_stage_stall", "Current 0.04A → S4 stage stall");
  assert(c2.confidence === 84, "Current 0.04A → confidence 84%");

  const c3 = await runCurrentPatternV2({ current: 0.08 });
  assert(c3.found === true && c3.pattern === "s2_stage_stall", "Current 0.08A → S2 stage stall");
  assert(c3.confidence === 86, "Current 0.08A → confidence 86%");

  const c4 = await runCurrentPatternV2({ current: 0.12 });
  assert(c4.found === true && c4.pattern === "s1_compute_issue", "Current 0.12A → S1 compute issue");
  assert(c4.confidence === 88, "Current 0.12A → confidence 88%");

  const c5 = await runCurrentPatternV2({ current: 0.25 });
  assert(c5.found === true && c5.pattern === "late_stage_or_abnormal", "Current 0.25A → late stage");
  assert(c5.confidence === 60, "Current 0.25A → confidence 60%");

  const cNull = await runCurrentPatternV2({ current: null });
  assert(cNull.found === false, "Current null → not found");

  // Panic Intelligence V2
  const { runPanicIntelligenceV2 } = require(path.join(distBase, "intelligence", "panicIntelligenceV2.js"));

  const p1 = await runPanicIntelligenceV2({ panicText: "nand storage boot panic" });
  assert(p1.found === true, "Panic 'nand storage boot panic' → found");
  assert(p1.family === "storage_nand", "Panic NAND → family storage_nand");
  assert(p1.likelySections.length > 0, "Panic NAND → has likely sections");
  assert(p1.likelyRails.length > 0, "Panic NAND → has likely rails");
  assert(p1.confidence > 0, "Panic NAND → confidence > 0");

  const p2 = await runPanicIntelligenceV2({ panicText: "sensor i2c panic timeout" });
  assert(p2.found === true && p2.family === "sensor_i2c", "Panic 'sensor i2c' → family sensor_i2c");

  const p3 = await runPanicIntelligenceV2({ panicText: "audio codec panic route" });
  assert(p3.found === true && p3.family === "audio_codec", "Panic 'audio codec' → family audio_codec");

  const p4 = await runPanicIntelligenceV2({ panicText: "" });
  assert(p4.found === false, "Panic empty → not found");

  const p5 = await runPanicIntelligenceV2({ panicText: "random text no keywords" });
  assert(p5.found === false, "Panic irrelevant text → not found (no false positive)");

  // Restore Intelligence V2
  const { runRestoreIntelligenceV2 } = require(path.join(distBase, "intelligence", "restoreIntelligenceV2.js"));

  const r1 = await runRestoreIntelligenceV2({ restoreText: "error 4013 restore failed communication" });
  assert(r1.found === true, "Restore '4013' → found");
  assert(r1.family === "nand_data_path", "Restore 4013 → family nand_data_path");
  assert(r1.likelyRails.some((r) => r.includes("NAND")), "Restore 4013 → NAND rails");

  const r2 = await runRestoreIntelligenceV2({ restoreText: "error 9 usb disconnect cable" });
  assert(r2.found === true && r2.family === "usb_power_drop", "Restore 'error 9' → family usb_power_drop");

  const r3 = await runRestoreIntelligenceV2({ restoreText: "" });
  assert(r3.found === false, "Restore empty → not found");

  const r4 = await runRestoreIntelligenceV2({ restoreText: "4013", restorePercent: 10 });
  assert(r4.stageHint === "very_early_restore" || r4.stageHint === "early_restore", "Restore 10% → early stage hint");

  const r5 = await runRestoreIntelligenceV2({ restoreText: "4013", restorePercent: 60 });
  assert(r5.stageHint === "mid_restore", "Restore 60% → mid restore stage hint");

  // Fusion Engine V1
  const { runFusionEngineV1 } = require(path.join(distBase, "intelligence", "fusionEngineV1.js"));

  const f1 = await runFusionEngineV1({
    processed: {},
    panic: { found: true, family: "storage_nand", likelySections: ["NAND Flash"], likelyRails: ["PP2V63_NAND"], likelyFaultTypes: ["nand_failure"], confidence: 85, confidenceEvidence: ["nand matched"] },
    restore: { found: true, family: "nand_data_path", likelySections: ["NAND Flash"], likelyRails: ["PP0V9_NAND"], likelyFaultTypes: ["storage_failure"], confidence: 80, confidenceEvidence: ["4013 matched"] },
    current: { found: true, pattern: "s2_stage_stall", likelyStages: ["S2"], likelyFaultTypes: ["s2_rail_failure"], confidence: 86, confidenceEvidence: ["0.08A matched"] },
  });
  assert(f1.found === true, "Fusion: all 3 engines → found");
  assert(f1.primary.source === "panic", "Fusion: panic has highest priority (panic > restore > current)");
  assert(f1.confidence >= 85, "Fusion: confidence >= 85%");
  assert(f1.finalSection === "NAND Flash", "Fusion: final section from panic primary");
  assert(f1.conflictExplanation.length > 0, "Fusion: explains priority reasoning");

  const f2 = await runFusionEngineV1({
    processed: {},
    panic: null,
    restore: { found: true, family: "usb_power_drop", likelySections: ["Charging"], likelyRails: ["PP_VDD_MAIN"], likelyFaultTypes: ["usb_failure"], confidence: 80, confidenceEvidence: [] },
    current: { found: true, pattern: "no_start_or_main_missing", likelyStages: ["MAIN"], likelyFaultTypes: ["main_missing"], confidence: 72, confidenceEvidence: [] },
  });
  assert(f2.primary.source === "restore", "Fusion: restore > current when no panic");

  const f3 = await runFusionEngineV1({
    processed: {},
    panic: null,
    restore: null,
    current: null,
  });
  assert(f3.found === false, "Fusion: no signals → not found");
  assert(f3.confidence === 0, "Fusion: no signals → confidence 0");

  // Input Processor
  const { processInput } = require(path.join(distBase, "intelligence", "inputProcessor.js"));

  const ip1 = await processInput({ text: "bhai iPhone 11 Pro dead hai current 0.02", message: "", model: "" });
  assert(ip1.model === "iPhone 11 Pro", "Input: model detected from text");
  assert(ip1.current === 0.02, "Input: current value extracted");
  assert(ip1.symptoms.length > 0, "Input: symptoms extracted");

  const ip2 = await processInput({ text: "", message: "", model: "iPhone 14 Plus", current: "0.08" });
  assert(ip2.model === "iPhone 14 Plus", "Input: explicit model used");
  assert(ip2.current === 0.08, "Input: string current parsed to number");

  // Missing Data Gate
  const { checkMissingData, buildFollowUpQuestions } = require(path.join(distBase, "intelligence", "missingDataGate.js"));

  const g1 = checkMissingData({ model: "iPhone 11 Pro", current: 0.02, symptoms: ["dead"] });
  assert(g1.enoughData === true, "Gate: model + current + symptom → enough data");

  const g2 = checkMissingData({ model: null, current: null, symptoms: [] });
  assert(g2.enoughData === false, "Gate: all missing → not enough data");
  assert(g2.missing.includes("model"), "Gate: missing model flagged");
  assert(g2.missing.includes("current"), "Gate: missing current flagged");

  const q1 = buildFollowUpQuestions(["model", "current"]);
  assert(q1.length >= 2, "Gate: follow-up questions generated");

  // Reply Intelligence V2
  const { buildReplyV2 } = require(path.join(distBase, "intelligence", "replyIntelligenceV2.js"));

  const rep1 = await buildReplyV2({
    processed: { model: "iPhone 11 Pro" },
    panic: { found: true, family: "storage_nand", likelySections: ["NAND Flash"], likelyRails: ["PP2V63_NAND"], likelyFaultTypes: ["nand_failure"] },
    restore: null,
    current: null,
    fault: { found: true, section: "NAND Flash", rails: ["PP2V63_NAND"], confidence: 85, source: "panic", evidence: ["nand matched"] },
  });
  assert(rep1.replyText.includes("Model:"), "Reply: contains Model:");
  assert(rep1.replyText.includes("Likely Section:"), "Reply: contains Likely Section:");
  assert(rep1.replyText.includes("Confidence:"), "Reply: contains Confidence:");
  assert(rep1.replyText.includes("Possible Causes:"), "Reply: contains Possible Causes:");
  assert(rep1.replyText.includes("Next Checks:"), "Reply: contains Next Checks:");
  assert(rep1.mode === "strong_diagnosis", "Reply: mode is strong_diagnosis");

  const rep2 = await buildReplyV2({
    processed: { model: null },
    fault: { found: false, confidence: 0 },
  });
  assert(rep2.mode === "follow_up", "Reply: missing data → follow_up mode");
  assert(rep2.replyText.includes("Need More Data"), "Reply: follow-up says Need More Data");
}

// ─────────────────────────────────────────────
// 3. FULL ORCHESTRATOR TEST
// ─────────────────────────────────────────────
async function testOrchestrator() {
  log("\n\x1b[36m", "═══ 3. DIAGNOSIS ORCHESTRATOR TESTS ═══\x1b[0m");

  const distBase = path.join(__dirname, "dist-server", "src", "services");
  const { default: runDiagnosisOrchestrator } = require(path.join(distBase, "orchestrator", "diagnosisOrchestrator.js"));

  // Test 1: Strong NAND diagnosis
  const d1 = await runDiagnosisOrchestrator({
    text: "iPhone 11 Pro dead hai nand panic aa raha hai",
    model: "iPhone 11 Pro",
    current: "0.08",
    panicText: "nand storage boot panic",
  });
  assert(d1.ok === true, "Orchestrator: returns ok: true");
  assert(d1.replyText.length > 20, "Orchestrator: reply text generated (>20 chars)");
  assert(d1.fault.found === true, "Orchestrator: fault found");
  assert(d1.confidence > 0, "Orchestrator: confidence > 0");
  assert(d1.panic.found === true, "Orchestrator: panic engine fired");
  assert(d1.current.found === true, "Orchestrator: current engine fired");

  // Test 2: Restore error 4013
  const d2 = await runDiagnosisOrchestrator({
    text: "restore error 4013 communication failed",
    restoreText: "error 4013 communication lost",
  });
  assert(d2.ok === true, "Orchestrator: restore 4013 → ok");
  assert(d2.restore.found === true, "Orchestrator: restore engine matched 4013");
  assert(d2.replyText.length > 20, "Orchestrator: restore reply generated");

  // Test 3: Current only (0A = dead)
  const d3 = await runDiagnosisOrchestrator({
    text: "dead board",
    current: "0",
  });
  assert(d3.ok === true, "Orchestrator: current 0A → ok");
  assert(d3.current.found === true, "Orchestrator: current engine matched 0A");
  assert(d3.current.pattern === "no_start_or_main_missing", "Orchestrator: 0A → no_start_or_main_missing");

  // Test 4: Minimal input (should ask follow-up)
  const d4 = await runDiagnosisOrchestrator({
    text: "phone not working",
  });
  assert(d4.ok === true, "Orchestrator: weak input → ok (no crash)");
  assert(d4.replyText.length > 10, "Orchestrator: weak input → still generates reply");

  // Test 5: Empty input (should NOT crash)
  const d5 = await runDiagnosisOrchestrator({});
  assert(d5.ok === true, "Orchestrator: empty input → ok (no crash)");
  assert(typeof d5.replyText === "string", "Orchestrator: empty input → replyText is string");

  // Test 6: Hinglish input
  const d6 = await runDiagnosisOrchestrator({
    text: "bhai 11 pro dead hai current 0.02 aa raha hai panic nand",
    panicText: "nand storage panic boot",
  });
  assert(d6.ok === true, "Orchestrator: Hinglish input → ok");
  assert(d6.processed?.model === "iPhone 11 Pro", "Orchestrator: Hinglish → model detected");

  // Test 7: Fusion priority check (panic > restore > current)
  const d7 = await runDiagnosisOrchestrator({
    text: "error 4013 nand panic",
    panicText: "nand storage panic boot",
    restoreText: "error 4013 restore failed",
    current: "0.08",
  });
  assert(d7.fusion.primary?.source === "panic", "Orchestrator: fusion primary = panic (highest priority)");

  // Test 8: 10 rapid calls (stress)
  const stressResults = [];
  for (let i = 0; i < 10; i++) {
    const sr = await runDiagnosisOrchestrator({
      text: `test case ${i} iPhone 11 Pro current 0.0${i % 9 + 1}`,
      current: `0.0${i % 9 + 1}`,
    });
    stressResults.push(sr);
  }
  assert(stressResults.every((r) => r.ok === true), "Stress: 10 rapid calls → all ok");
  assert(stressResults.every((r) => typeof r.replyText === "string"), "Stress: 10 rapid calls → all have reply text");
}

// ─────────────────────────────────────────────
// 3b. MODEL ALIAS TESTS
// ─────────────────────────────────────────────
async function testModelAliases() {
  log("\n\x1b[36m", "═══ 3b. MODEL ALIAS TESTS ═══\x1b[0m");

  const distBase = path.join(__dirname, "dist-server", "src", "services");
  const { detectModel } = require(path.join(distBase, "intelligence", "modelAlias.js"));

  // Test expanded aliases
  const cases = [
    ["bhai 16 pro max dead hai", "iPhone 16 Pro Max"],
    ["15 pro not booting", "iPhone 15 Pro"],
    ["iphone 14 pro dead", "iPhone 14 Pro"],
    ["13 pro max boot loop", "iPhone 13 Pro Max"],
    ["12 mini display issue", "iPhone 12 Mini"],
    ["11 pro max restart", "iPhone 11 Pro Max"],
    ["11 pro dead hai", "iPhone 11 Pro"],
    ["iphone 11 charging issue", "iPhone 11"],
    ["se 3 dead board", "iPhone SE 3rd Gen"],
    ["se 2020 restart", "iPhone SE 2nd Gen"],
    ["xs max no power", "iPhone XS Max"],
    ["iphone xr boot loop", "iPhone XR"],
    ["iphone x dead", "iPhone X"],
    ["8 plus no charge", "iPhone 8 Plus"],
    ["iphone 7 dead hai", "iPhone 7"],
    ["6s plus no display", "iPhone 6s Plus"],
    ["random text no model", null],
  ];

  for (const [text, expected] of cases) {
    const result = detectModel(text);
    assert(result === expected, `Model alias: "${text}" → ${expected || "null"}`);
  }
}

// ─────────────────────────────────────────────
// 3c. BOARD DAMAGE DETECTOR TESTS
// ─────────────────────────────────────────────
async function testBoardDamageDetector() {
  log("\n\x1b[36m", "═══ 3c. BOARD DAMAGE DETECTOR TESTS ═══\x1b[0m");

  const distBase = path.join(__dirname, "dist-server", "src", "services");
  const { detectBoardDamage } = require(path.join(distBase, "intelligence", "boardDamageDetector.js"));

  const b1 = detectBoardDamage({ textHint: "board photo corrosion water damage near connector" });
  assert(b1.detected === true, "Board: corrosion + water → detected");
  assert(b1.damageTypes.includes("corrosion_water_damage"), "Board: corrosion type matched");
  assert(b1.damageTypes.includes("connector_flex_damage"), "Board: connector type matched");
  assert(b1.likelySections.length > 0, "Board: sections identified");
  assert(b1.confidence >= 70, "Board: confidence >= 70%");
  assert(b1.replyText.includes("Board Damage Detected"), "Board: reply contains detection");

  const b2 = detectBoardDamage({ textHint: "burn mark on board near CPU hot spot" });
  assert(b2.detected === true, "Board: burn → detected");
  assert(b2.damageTypes.includes("burn_short_damage"), "Board: burn type matched");

  const b3 = detectBoardDamage({ textHint: "missing component on board near pad" });
  assert(b3.detected === true, "Board: missing component → detected");
  assert(b3.damageTypes.includes("missing_component"), "Board: missing component type matched");

  const b4 = detectBoardDamage({ textHint: "no issues random text" });
  assert(b4.detected === false, "Board: no keywords → not detected");
  assert(b4.isBoardPhoto === false, "Board: no keywords → not a board photo");

  const b5 = detectBoardDamage({ textHint: "board shorted low resistance ground short burn" });
  assert(b5.detected === true, "Board: short circuit → detected");
  assert(b5.damageTypes.includes("short_circuit"), "Board: short circuit type matched");
  assert(b5.confidence >= 80, "Board: multiple damage types → high confidence");

  // Test orchestrator integration
  const { default: runDiagnosisOrchestrator } = require(path.join(distBase, "orchestrator", "diagnosisOrchestrator.js"));

  const d1 = await runDiagnosisOrchestrator({
    text: "board photo hai corrosion water damage near connector",
    mediaType: "image",
    imageText: "board corrosion water",
  });
  assert(d1.ok === true, "Orchestrator: board damage image → ok");
  assert(d1.replyText.includes("Board Damage"), "Orchestrator: board damage → reply mentions damage");
  assert(d1.fault.source === "board_photo", "Orchestrator: fault source = board_photo");
}

// ─────────────────────────────────────────────
// 3d. SESSION EXPIRY TEST
// ─────────────────────────────────────────────
async function testSessionExpiry() {
  log("\n\x1b[36m", "═══ 3d. SESSION EXPIRY TEST ═══\x1b[0m");

  const Database = require("better-sqlite3");
  const testDbPath = path.join(__dirname, "data", "voltos-session-test.sqlite");
  if (fs.existsSync(testDbPath)) fs.unlinkSync(testDbPath);
  const db = new Database(testDbPath);
  db.exec(`CREATE TABLE IF NOT EXISTS auth_sessions (
    token TEXT PRIMARY KEY, email TEXT NOT NULL, role TEXT NOT NULL,
    created_at TEXT NOT NULL, last_seen_at TEXT NOT NULL
  )`);

  // Insert a session that's 25 hours old (expired)
  const oldDate = new Date(Date.now() - 25 * 60 * 60 * 1000).toISOString();
  db.prepare("INSERT INTO auth_sessions (token, email, role, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?)")
    .run("old-token-expired", "admin@voltos.local", "admin", oldDate, oldDate);

  // Insert a fresh session
  const freshDate = new Date().toISOString();
  db.prepare("INSERT INTO auth_sessions (token, email, role, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?)")
    .run("fresh-token-valid", "admin@voltos.local", "admin", freshDate, freshDate);

  // Verify old session exists
  const oldRow = db.prepare("SELECT * FROM auth_sessions WHERE token = ?").get("old-token-expired");
  assert(!!oldRow, "Session expiry: old session exists in DB before check");

  // Verify fresh session exists
  const freshRow = db.prepare("SELECT * FROM auth_sessions WHERE token = ?").get("fresh-token-valid");
  assert(!!freshRow, "Session expiry: fresh session exists in DB");

  // Check that created_at is >24h ago for old
  const oldCreated = new Date(oldRow.created_at).getTime();
  assert(Date.now() - oldCreated > 24 * 60 * 60 * 1000, "Session expiry: old session is >24h old");

  // Check fresh is <24h
  const freshCreated = new Date(freshRow.created_at).getTime();
  assert(Date.now() - freshCreated < 24 * 60 * 60 * 1000, "Session expiry: fresh session is <24h old");

  db.close();
  fs.unlinkSync(testDbPath);
}

// ─────────────────────────────────────────────
// 3e. CONVERSATION MEMORY PERSISTENCE TESTS
// ─────────────────────────────────────────────
async function testConversationMemory() {
  log("\n\x1b[36m", "═══ 3e. CONVERSATION MEMORY PERSISTENCE ═══\x1b[0m");

  const distBase = path.join(__dirname, "dist-server", "src", "services");
  const { getMemory, updateMemory, clearMemory } = require(path.join(distBase, "intelligence", "conversationMemory.js"));

  const testPhone = "91TEST000001";

  // Clean up from previous runs
  clearMemory(testPhone);

  // Test: initially empty
  const m0 = getMemory(testPhone);
  assert(!m0.model, "Memory: initially empty (no model)");

  // Test: save model
  updateMemory(testPhone, { model: "iPhone 13 Pro" });
  const m1 = getMemory(testPhone);
  assert(m1.model === "iPhone 13 Pro", "Memory: model persisted to SQLite");

  // Test: save current (second message)
  updateMemory(testPhone, { current: 0.04 });
  const m2 = getMemory(testPhone);
  assert(m2.model === "iPhone 13 Pro", "Memory: model still remembered from msg 1");
  assert(m2.current === 0.04, "Memory: current saved from msg 2");

  // Test: save panic (third message)
  updateMemory(testPhone, { panicText: "nand storage panic" });
  const m3 = getMemory(testPhone);
  assert(m3.model === "iPhone 13 Pro", "Memory: model still remembered from msg 1");
  assert(m3.current === 0.04, "Memory: current still remembered from msg 2");
  assert(m3.panicText && m3.panicText.includes("nand"), "Memory: panic saved from msg 3");

  // Test: symptoms accumulate
  updateMemory(testPhone, { symptoms: ["dead", "no_power"] });
  updateMemory(testPhone, { symptoms: ["boot_loop"] });
  const m4 = getMemory(testPhone);
  assert(m4.symptoms && m4.symptoms.includes("dead"), "Memory: symptom 'dead' accumulated");
  assert(m4.symptoms && m4.symptoms.includes("boot_loop"), "Memory: symptom 'boot_loop' accumulated");

  // Test: message count increments
  assert(typeof m4.messageCount === "number" && m4.messageCount >= 4, "Memory: message count >= 4");

  // Test: save diagnosis result
  updateMemory(testPhone, { lastSection: "NAND Flash", lastConfidence: 85 });
  const m5 = getMemory(testPhone);
  assert(m5.lastSection === "NAND Flash", "Memory: lastSection saved");
  assert(m5.lastConfidence === 85, "Memory: lastConfidence saved");

  // Test: clear memory
  clearMemory(testPhone);
  const m6 = getMemory(testPhone);
  assert(!m6.model, "Memory: cleared successfully");

  // Clean up
  clearMemory(testPhone);
}

// ─────────────────────────────────────────────
// 3f. MULTI-MESSAGE MERGING TEST (end-to-end)
// ─────────────────────────────────────────────
async function testMultiMessageMerging() {
  log("\n\x1b[36m", "═══ 3f. MULTI-MESSAGE MERGING ═══\x1b[0m");

  const distBase = path.join(__dirname, "dist-server", "src", "services");
  const { default: runDiagnosisOrchestrator } = require(path.join(distBase, "orchestrator", "diagnosisOrchestrator.js"));
  const { clearMemory, getMemory } = require(path.join(distBase, "intelligence", "conversationMemory.js"));

  const testPhone = "91MERGE00001";
  clearMemory(testPhone);

  // Message 1: technician sends only model
  const d1 = await runDiagnosisOrchestrator({
    text: "bhai iPhone 13 Pro hai",
    phone: testPhone,
  });
  assert(d1.ok === true, "MultiMsg: msg1 (model only) → ok");
  assert(d1.processed.model === "iPhone 13 Pro", "MultiMsg: msg1 → model detected");

  // Verify memory saved
  const mem1 = getMemory(testPhone);
  assert(mem1.model === "iPhone 13 Pro", "MultiMsg: model saved to memory after msg1");

  // Message 2: technician sends only current reading
  const d2 = await runDiagnosisOrchestrator({
    text: "current 0.04 aa raha hai",
    phone: testPhone,
  });
  assert(d2.ok === true, "MultiMsg: msg2 (current only) → ok");
  assert(d2.processed.model === "iPhone 13 Pro", "MultiMsg: msg2 → model recalled from memory");
  assert(d2.processed.current === 0.04, "MultiMsg: msg2 → current extracted");

  // Message 3: technician sends panic info
  const d3 = await runDiagnosisOrchestrator({
    text: "panic me nand storage dikh raha hai",
    panicText: "nand storage panic boot",
    phone: testPhone,
  });
  assert(d3.ok === true, "MultiMsg: msg3 (panic) → ok");
  assert(d3.processed.model === "iPhone 13 Pro", "MultiMsg: msg3 → model still from memory");
  assert(d3.panic.found === true, "MultiMsg: msg3 → panic detected");
  assert(d3.fault.found === true, "MultiMsg: msg3 → fault found with combined data");
  assert(d3.confidence > 0, "MultiMsg: msg3 → confidence > 0");
  assert(d3.replyText.includes("iPhone 13 Pro") || d3.replyText.includes("Model:"), "MultiMsg: msg3 → reply includes model from memory");

  // Verify final memory state
  const memFinal = getMemory(testPhone);
  assert(memFinal.model === "iPhone 13 Pro", "MultiMsg: final memory has model");
  assert(memFinal.current === 0.04, "MultiMsg: final memory has current");
  assert(memFinal.panicText && memFinal.panicText.includes("nand"), "MultiMsg: final memory has panic");
  assert(memFinal.lastSection, "MultiMsg: final memory has lastSection from diagnosis");
  assert(typeof memFinal.messageCount === "number" && memFinal.messageCount >= 3, "MultiMsg: message count >= 3");

  // Clean up
  clearMemory(testPhone);
}

// ─────────────────────────────────────────────
// 3g. OPENAI REFINER TEST (fallback mode)
// ─────────────────────────────────────────────
async function testReplyRefiner() {
  log("\n\x1b[36m", "═══ 3g. OPENAI REFINER (fallback) ═══\x1b[0m");

  const distBase = path.join(__dirname, "dist-server", "src", "services");
  const { refineReply } = require(path.join(distBase, "intelligence", "replyRefiner.js"));

  // Without API key, should return raw reply unchanged
  const rawReply = "Model: iPhone 11 Pro\nLikely Section: NAND Flash\nConfidence: 85%";
  const result = await refineReply({ rawReply });
  assert(result === rawReply, "Refiner: no API key → returns raw reply unchanged");

  // Test with empty reply
  const emptyResult = await refineReply({ rawReply: "" });
  assert(emptyResult === "", "Refiner: empty input → returns empty");
}

// ─────────────────────────────────────────────
// 4. API ROUTE TESTS (HTTP)
// ─────────────────────────────────────────────
async function testApiRoutes() {
  log("\n\x1b[36m", "═══ 4. API ROUTE TESTS ═══\x1b[0m");

  // Start server on test port
  process.env.PORT = String(PORT);
  process.env.VOLTOS_ADMIN_EMAIL = ADMIN_EMAIL;
  process.env.VOLTOS_ADMIN_PASSWORD = ADMIN_PASSWORD;
  process.env.NODE_ENV = "test";

  const { app } = require("./dist-server/src/backendApp.js");
  server = app.listen(PORT);
  await new Promise((r) => setTimeout(r, 500));

  // Health check
  const h = await req("GET", "/health");
  assert(h.status === 200 && h.body.ok === true, "GET /health → 200 ok");
  assert(typeof h.body.uptime === "number", "GET /health → uptime present");

  // Auth: login with wrong password
  const badLogin = await req("POST", "/auth/login", { email: ADMIN_EMAIL, password: "wrong" });
  assert(badLogin.status === 401, "POST /auth/login wrong password → 401");

  // Auth: login correct
  const goodLogin = await req("POST", "/auth/login", { email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
  assert(goodLogin.status === 200 && goodLogin.body.ok === true, "POST /auth/login correct → 200 ok");
  assert(typeof goodLogin.body.token === "string" && goodLogin.body.token.length > 10, "POST /auth/login → returns token");
  authToken = goodLogin.body.token;

  // Protected routes without auth
  const noAuth = await req("GET", "/api/dashboard/summary");
  assert(noAuth.status === 401, "GET /api/dashboard/summary without auth → 401");

  // Dashboard summary
  const dash = await authReq("GET", "/api/dashboard/summary");
  assert(dash.status === 200 && dash.body.ok === true, "GET /api/dashboard/summary → 200 ok");
  assert(Array.isArray(dash.body.chats), "GET /api/dashboard/summary → chats array");

  // Chats list
  const chatsList = await authReq("GET", "/api/chats");
  assert(chatsList.status === 200 && chatsList.body.ok === true, "GET /api/chats → 200 ok");

  // Webhook verification (GET)
  const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN || "voltos-verify-token";
  const wv = await req("GET", `/webhook?hub.mode=subscribe&hub.verify_token=${verifyToken}&hub.challenge=test_challenge_123`);
  assert(wv.status === 200, "GET /webhook verification → 200");

  const wvBad = await req("GET", "/webhook?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=test");
  assert(wvBad.status === 403, "GET /webhook wrong token → 403");

  // Webhook POST (inbound message simulation)
  const webhookPayload = {
    phoneNumber: "919999888877",
    technicianName: "TestTech",
    messageType: "text",
    body: "bhai iPhone 11 Pro dead hai current 0.02 nand panic aa raha hai",
  };
  const wp = await req("POST", "/webhook", webhookPayload);
  assert(wp.status === 200 && wp.body.ok === true, "POST /webhook inbound message → 200 ok");
  assert(wp.body.processed >= 1, "POST /webhook → processed >= 1");
  assert(wp.body.replies?.length >= 1, "POST /webhook → reply generated");
  assert(typeof wp.body.replies[0].replyText === "string" && wp.body.replies[0].replyText.length > 10, "POST /webhook → reply text is meaningful");
  testConversationId = wp.body.replies[0].conversationId;

  // Verify the webhook reply format matches blueprint
  const replyText = wp.body.replies[0].replyText;
  assert(replyText.includes("Model:"), "Webhook reply contains 'Model:'");
  assert(replyText.includes("Confidence:"), "Webhook reply contains 'Confidence:'");

  // Check chats after webhook (should have new conversation)
  const chatsAfter = await authReq("GET", "/api/chats");
  assert(chatsAfter.body.chats.length >= 1, "Chats updated after webhook message");
  const ourChat = chatsAfter.body.chats.find((c) => c.phoneNumber === "919999888877");
  assert(ourChat, "New conversation created for test phone");

  // Get chat messages
  if (testConversationId) {
    const thread = await authReq("GET", `/api/chats/${testConversationId}/messages`);
    assert(thread.status === 200 && thread.body.ok === true, "GET /api/chats/:id/messages → 200 ok");
    assert(thread.body.messages.length >= 2, "Chat thread has inbound + outbound messages");
    assert(thread.body.messages.some((m) => m.direction === "inbound"), "Thread has inbound message");
    assert(thread.body.messages.some((m) => m.direction === "outbound"), "Thread has outbound message");
  }

  // Manual reply
  if (testConversationId) {
    const reply = await authReq("POST", `/api/chats/${testConversationId}/reply`, {
      replyText: "Manual test reply from admin",
    });
    assert(reply.status === 200 && reply.body.ok === true, "POST /api/chats/:id/reply → 200 ok");
    assert(reply.body.message, "Manual reply stored as message");
  }

  // Diagnosis API
  const diag = await authReq("POST", "/api/diagnosis/run", {
    model: "iPhone 11 Pro",
    current: "0.04",
    text: "S4 stage stuck",
    panicText: "nand boot",
  });
  assert(diag.status === 200 && diag.body.ok === true, "POST /api/diagnosis/run → 200 ok");
  assert(diag.body.replyText.length > 10, "Diagnosis API → reply text generated");
  assert(typeof diag.body.confidence === "number", "Diagnosis API → confidence number");

  // Invalid chat ID
  const badChat = await authReq("GET", "/api/chats/abc/messages");
  assert(badChat.status === 400, "GET /api/chats/abc/messages → 400 invalid ID");

  // Logout
  const lo = await authReq("POST", "/auth/logout");
  assert(lo.status === 200 && lo.body.ok === true, "POST /auth/logout → 200 ok");

  // Token should be invalid after logout
  const afterLogout = await authReq("GET", "/api/dashboard/summary");
  assert(afterLogout.status === 401, "Token invalid after logout → 401");
}

// ─────────────────────────────────────────────
// 5. WHATSAPP PIPELINE TESTS
// ─────────────────────────────────────────────
async function testWhatsappPipeline() {
  log("\n\x1b[36m", "═══ 5. WHATSAPP PIPELINE TESTS ═══\x1b[0m");

  // Re-login for subsequent tests
  const loginRes = await req("POST", "/auth/login", { email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
  authToken = loginRes.body.token;

  // Test Meta-format payload
  const metaPayload = {
    entry: [{
      changes: [{
        value: {
          messages: [{
            from: "918888777766",
            type: "text",
            text: { body: "iPhone 12 dead hai current 0.000" },
          }],
          contacts: [{ profile: { name: "MetaTech" } }],
        },
      }],
    }],
  };
  const meta = await req("POST", "/webhook", metaPayload);
  assert(meta.status === 200 && meta.body.ok === true, "Webhook: Meta-format payload → 200 ok");
  assert(meta.body.processed >= 1, "Webhook: Meta-format → processed");

  // Test image message type (without actual media — should handle gracefully)
  const imagePayload = {
    phoneNumber: "917777666655",
    technicianName: "ImageTech",
    messageType: "image",
    body: "panic screenshot",
    imageText: "SMC PANIC sensor I2C error watchdog storage nand",
  };
  const imgResult = await req("POST", "/webhook", imagePayload);
  assert(imgResult.status === 200 && imgResult.body.ok === true, "Webhook: image with OCR text → 200 ok");
  assert(imgResult.body.replies[0].replyText.length > 10, "Webhook: image OCR → diagnosis generated");

  // Test empty body (should not crash)
  const emptyPayload = { phoneNumber: "916666555544", body: "" };
  const emptyResult = await req("POST", "/webhook", emptyPayload);
  assert(emptyResult.status === 200, "Webhook: empty body → 200 (no crash)");

  // Test completely empty payload
  const nullPayload = {};
  const nullResult = await req("POST", "/webhook", nullPayload);
  assert(nullResult.status === 200, "Webhook: empty payload → 200 (no crash)");

  // Test 5 rapid messages (stress)
  const stressPromises = [];
  for (let i = 0; i < 5; i++) {
    stressPromises.push(req("POST", "/webhook", {
      phoneNumber: `91555000000${i}`,
      body: `test stress message ${i} iPhone 11 Pro current 0.0${i + 2}`,
    }));
  }
  const stressResults = await Promise.all(stressPromises);
  assert(stressResults.every((r) => r.status === 200), "Stress: 5 concurrent webhook messages → all 200");
  assert(stressResults.every((r) => r.body.ok === true), "Stress: 5 concurrent → all ok");

  // Test 5 panic cases
  const panicCases = [
    { phoneNumber: "91400000001", body: "nand storage panic boot loop", panicText: "nand storage" },
    { phoneNumber: "91400000002", body: "sensor i2c panic timeout", panicText: "sensor i2c" },
    { phoneNumber: "91400000003", body: "audio codec panic route", panicText: "audio codec" },
    { phoneNumber: "91400000004", body: "baseband modem panic", panicText: "baseband modem" },
    { phoneNumber: "91400000005", body: "smc watchdog panic thermal", panicText: "smc watchdog thermal" },
  ];
  const panicResults = [];
  for (const pc of panicCases) {
    const res = await req("POST", "/webhook", pc);
    panicResults.push(res);
  }
  assert(panicResults.every((r) => r.status === 200 && r.body.ok === true), "Panic: 5 different panic cases → all ok");
  assert(panicResults.every((r) => r.body.replies[0].replyText.length > 10), "Panic: 5 cases → all have reply text");
}

// ─────────────────────────────────────────────
// 6. DATA FILE VALIDATION
// ─────────────────────────────────────────────
async function testDataFiles() {
  log("\n\x1b[36m", "═══ 6. DATA FILE VALIDATION ═══\x1b[0m");

  const dataDir = path.join(__dirname, "src", "data");

  // faultMatrix.json
  const fmPath = path.join(dataDir, "faultMatrix.json");
  assert(fs.existsSync(fmPath), "faultMatrix.json exists");
  const fm = JSON.parse(fs.readFileSync(fmPath, "utf-8"));
  assert(typeof fm === "object" && fm !== null, "faultMatrix.json is valid JSON object");

  // currentPatterns.json
  const cpPath = path.join(dataDir, "currentPatterns.json");
  assert(fs.existsSync(cpPath), "currentPatterns.json exists");
  const cp = JSON.parse(fs.readFileSync(cpPath, "utf-8"));
  assert(typeof cp === "object" && cp !== null, "currentPatterns.json is valid JSON object");

  // panicDatabase.json
  const pdPath = path.join(dataDir, "panicDatabase.json");
  assert(fs.existsSync(pdPath), "panicDatabase.json exists");
  const pd = JSON.parse(fs.readFileSync(pdPath, "utf-8"));
  assert(typeof pd === "object" && pd !== null, "panicDatabase.json is valid JSON object");

  // bootSequence.json.json
  const bsPath = path.join(dataDir, "bootSequence.json.json");
  assert(fs.existsSync(bsPath), "bootSequence.json.json exists");
  const bs = JSON.parse(fs.readFileSync(bsPath, "utf-8"));
  assert(typeof bs === "object" && bs !== null, "bootSequence.json.json is valid JSON object");
}

// ─────────────────────────────────────────────
// 7. SECURITY TESTS
// ─────────────────────────────────────────────
async function testSecurity() {
  log("\n\x1b[36m", "═══ 7. SECURITY TESTS ═══\x1b[0m");

  // All /api routes require auth
  const routes = [
    ["GET", "/api/dashboard/summary"],
    ["GET", "/api/chats"],
    ["GET", "/api/chats/1/messages"],
    ["POST", "/api/chats/1/reply"],
    ["POST", "/api/diagnosis/run"],
  ];

  for (const [method, path] of routes) {
    const res = await req(method, path, method === "POST" ? {} : null);
    assert(res.status === 401, `${method} ${path} without auth → 401`);
  }

  // Webhook does NOT require auth (correct behavior)
  const webhookRes = await req("POST", "/webhook", { phoneNumber: "919000000000", body: "test" });
  assert(webhookRes.status === 200, "POST /webhook without auth → 200 (correct, webhook is open)");

  // Health does NOT require auth
  const healthRes = await req("GET", "/health");
  assert(healthRes.status === 200, "GET /health without auth → 200 (correct)");

  // Invalid token
  const fakeAuth = await req("GET", "/api/chats", null, { Authorization: "Bearer fake-token-xyz" });
  assert(fakeAuth.status === 401, "Invalid bearer token → 401");

  // .env file not served
  const envRes = await req("GET", "/.env");
  assert(envRes.status !== 200 || typeof envRes.body !== "string" || !envRes.body.includes("WHATSAPP"), ".env file not exposed via HTTP");
}

// ─────────────────────────────────────────────
// RUN ALL TESTS
// ─────────────────────────────────────────────
// ─────────────────────────────────────────────
// 8. VALIDATOR TESTS
// ─────────────────────────────────────────────
async function testValidators() {
  log("\n\x1b[36m", "═══ 8. VALIDATOR TESTS ═══\x1b[0m");

  // Re-login since testApiRoutes logs out
  const loginRes = await req("POST", "/auth/login", { email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
  authToken = loginRes.body.token;

  // Login validation — missing email
  const r1 = await req("POST", "/auth/login", { password: "test" });
  assert(r1.status === 400, "Login: missing email → 400");
  assert(r1.body.error === "Validation failed", "Login: validation error message");

  // Login validation — missing password
  const r2 = await req("POST", "/auth/login", { email: "test@test.com" });
  assert(r2.status === 400, "Login: missing password → 400");

  // Login validation — empty body
  const r3 = await req("POST", "/auth/login", {});
  assert(r3.status === 400, "Login: empty body → 400");
  assert(Array.isArray(r3.body.details), "Login: returns validation details array");

  // Chat reply validation — missing replyText
  const r4 = await authReq("POST", "/api/chats/1/reply", {});
  assert(r4.status === 400, "Chat reply: missing replyText → 400");

  // Chat reply validation — empty replyText
  const r5 = await authReq("POST", "/api/chats/1/reply", { replyText: "" });
  assert(r5.status === 400, "Chat reply: empty replyText → 400");

  // Conversation ID validation — non-numeric
  const r6 = await authReq("GET", "/api/chats/abc/messages");
  assert(r6.status === 400, "Chat messages: non-numeric ID → 400");

  // Conversation ID validation — numeric works
  const r7 = await authReq("GET", "/api/chats/999/messages");
  assert(r7.status === 200, "Chat messages: numeric ID → 200 (even if empty)");

  // Diagnosis validation — accepts valid payload
  const r8 = await authReq("POST", "/api/diagnosis/run", { text: "iPhone 11 dead", model: "iPhone 11" });
  assert(r8.status === 200, "Diagnosis: valid payload → 200");

  // Webhook validation — accepts empty object (should not crash)
  const r9 = await req("POST", "/webhook", {});
  assert(r9.status === 200, "Webhook: empty object → 200");

  // Webhook validation — accepts Meta format
  const r10 = await req("POST", "/webhook", {
    object: "whatsapp_business_account",
    entry: [{ changes: [{ value: { messages: [] } }] }],
  });
  assert(r10.status === 200, "Webhook: Meta format empty messages → 200");
}

// ─────────────────────────────────────────────
// 9. SANITIZER TESTS
// ─────────────────────────────────────────────
async function testSanitizer() {
  log("\n\x1b[36m", "═══ 9. SANITIZER TESTS ═══\x1b[0m");

  const { sanitizeText, sanitizePhone, sanitizeInboundMessage } = require("./dist-server/src/backend/sanitizer");

  // Basic sanitization
  assert(sanitizeText("hello world") === "hello world", "Sanitize: normal text unchanged");
  assert(sanitizeText("") === "", "Sanitize: empty string");
  assert(sanitizeText(null) === "", "Sanitize: null → empty");
  assert(sanitizeText(undefined) === "", "Sanitize: undefined → empty");
  assert(sanitizeText(42) === "", "Sanitize: number → empty");

  // Null byte removal
  assert(sanitizeText("hello\x00world") === "helloworld", "Sanitize: removes null bytes");

  // Control char removal (keeps \n and \t)
  assert(sanitizeText("hello\x01\x02\x03world") === "helloworld", "Sanitize: removes control chars");
  assert(sanitizeText("line1\nline2") === "line1\nline2", "Sanitize: preserves newlines");
  assert(sanitizeText("col1\tcol2") === "col1 col2", "Sanitize: preserves tabs as spaces");

  // Whitespace collapsing
  assert(sanitizeText("hello   world") === "hello world", "Sanitize: collapses multiple spaces");
  assert(sanitizeText("  hello  ") === "hello", "Sanitize: trims");

  // Excessive newlines
  assert(sanitizeText("a\n\n\n\nb") === "a\n\nb", "Sanitize: collapses 3+ newlines to 2");

  // Length cap
  const long = "a".repeat(20000);
  assert(sanitizeText(long).length === 16384, "Sanitize: caps at 16384 chars");
  assert(sanitizeText(long, 100).length === 100, "Sanitize: custom max length");

  // Phone sanitization
  assert(sanitizePhone("+919876543210") === "+919876543210", "Phone: valid international");
  assert(sanitizePhone("91-9876-543-210") === "919876543210", "Phone: strips dashes");
  assert(sanitizePhone("(+91) 98765 43210") === "+919876543210", "Phone: strips parens/spaces");
  assert(sanitizePhone(null) === "", "Phone: null → empty");
  assert(sanitizePhone("") === "", "Phone: empty → empty");

  // Inbound message sanitization
  const msg = {
    body: "iPhone 11\x00 dead hai",
    phoneNumber: "+91-9876-543210",
    technicianName: "Raju\x01 Bhai",
    imageText: "panic\x00 log text",
  };
  sanitizeInboundMessage(msg);
  assert(!msg.body.includes("\x00"), "InboundMsg: body null bytes removed");
  assert(msg.phoneNumber === "+919876543210", "InboundMsg: phone sanitized");
  assert(!msg.technicianName.includes("\x01"), "InboundMsg: name control chars removed");
  assert(!msg.imageText.includes("\x00"), "InboundMsg: imageText sanitized");
}

// ─────────────────────────────────────────────
// 10. ENHANCED HEALTH CHECK TESTS
// ─────────────────────────────────────────────
async function testHealthCheck() {
  log("\n\x1b[36m", "═══ 10. HEALTH CHECK TESTS ═══\x1b[0m");

  const r = await req("GET", "/health");
  assert(r.status === 200, "Health: returns 200");
  assert(r.body.ok === true, "Health: ok is true");
  assert(r.body.version === "1.0.0", "Health: version present");
  assert(typeof r.body.uptime === "number", "Health: uptime is number");
  assert(r.body.database && typeof r.body.database.ok === "boolean", "Health: database status present");
  assert(r.body.database.ok === true, "Health: database is connected");
  assert(typeof r.body.database.conversations === "number", "Health: conversation count present");
  assert(typeof r.body.database.messages === "number", "Health: message count present");
  assert(r.body.memory && typeof r.body.memory.rss === "number", "Health: memory RSS present");
  assert(r.body.memory && typeof r.body.memory.heapUsed === "number", "Health: memory heapUsed present");
  assert(typeof r.body.whatsapp === "object", "Health: WhatsApp config status present");
  assert(typeof r.body.openai === "object", "Health: OpenAI config status present");
}

async function main() {
  console.log("\n\x1b[1m\x1b[35m╔══════════════════════════════════════════╗");
  console.log("║    VOLTOS FULL SYSTEM TEST SUITE         ║");
  console.log("╚══════════════════════════════════════════╝\x1b[0m\n");

  const startTime = Date.now();

  try {
    await testDatabase();
    await testIntelligenceEngines();
    await testOrchestrator();
    await testModelAliases();
    await testBoardDamageDetector();
    await testSessionExpiry();
    await testConversationMemory();
    await testMultiMessageMerging();
    await testReplyRefiner();
    await testApiRoutes();
    await testValidators();
    await testWhatsappPipeline();
    await testDataFiles();
    await testSecurity();
    await testSanitizer();
    await testHealthCheck();
  } catch (error) {
    console.error("\n\x1b[31mFATAL ERROR:\x1b[0m", error);
    failed++;
  } finally {
    if (server) {
      server.close();
    }
  }

  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);

  console.log("\n\x1b[1m═══════════════════════════════════════════");
  console.log(" RESULTS");
  console.log("═══════════════════════════════════════════\x1b[0m");
  console.log(`\x1b[32m  PASSED: ${passed}\x1b[0m`);
  console.log(`\x1b[31m  FAILED: ${failed}\x1b[0m`);
  if (skipped) console.log(`\x1b[33m  SKIPPED: ${skipped}\x1b[0m`);
  console.log(`  TOTAL:  ${passed + failed + skipped}`);
  console.log(`  TIME:   ${elapsed}s`);
  console.log("");

  if (failed === 0) {
    console.log("\x1b[32m\x1b[1m  ✅ ALL TESTS PASSED — SYSTEM READY\x1b[0m\n");
  } else {
    console.log("\x1b[31m\x1b[1m  ❌ SOME TESTS FAILED — FIX BEFORE LAUNCH\x1b[0m\n");
    console.log("  Failed tests:");
    for (const r of results) {
      if (r.status === "FAIL") console.log(`    - ${r.label}`);
    }
    console.log("");
  }

  process.exit(failed > 0 ? 1 : 0);
}

main();
