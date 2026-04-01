const { app } = require("electron");
const {
  createSession,
  validateSession,
  clearSession,
  saveCase,
  listCases,
} = require("../dist-electron/electron/storage.js");

async function main() {
  await app.whenReady();

  const before = listCases().length;
  const session = createSession("admin@voltos.local");
  const validated = validateSession(session.token);

  const payload = {
    model: "iPhone 11 Pro",
    current: "0.020",
    symptom: "boot loop restart",
    panicText: "nand",
    restoreText: "4013",
    section: "NAND Flash",
    rails: ["PP2V63_NAND", "PP0V9_NAND"],
    confidence: 82,
    source: "fusion",
    replyText: "Model: iPhone 11 Pro",
    evidence: ["panic keyword", "restore code"],
  };

  const first = saveCase(payload);
  const second = saveCase(payload);
  const after = listCases().length;

  clearSession(session.token);

  console.log(
    JSON.stringify(
      {
        before,
        after,
        validated: Boolean(validated),
        sameCaseId: first.id === second.id,
        duplicateBlocked: after - before <= 1,
      },
      null,
      2
    )
  );

  app.quit();
}

main().catch((error) => {
  console.error(error);
  app.quit();
  process.exit(1);
});
