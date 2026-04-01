const http = require("http");
const https = require("https");

function env(name, required = true) {
  const value = process.env[name];
  if (required && !value) throw new Error(`Missing required env: ${name}`);
  return value || "";
}

function requestJson(url, options = {}, body) {
  return new Promise((resolve, reject) => {
    const target = new URL(url);
    const lib = target.protocol === "https:" ? https : http;
    const req = lib.request(
      target,
      { method: options.method || "GET", headers: options.headers || {} },
      (res) => {
        let raw = "";
        res.on("data", (chunk) => (raw += chunk));
        res.on("end", () => {
          let parsed = raw;
          try {
            parsed = raw ? JSON.parse(raw) : null;
          } catch {}
          resolve({ status: res.statusCode || 0, body: parsed });
        });
      }
    );
    req.on("error", reject);
    if (body) req.write(typeof body === "string" ? body : JSON.stringify(body));
    req.end();
  });
}

async function run() {
  const apiVersion = env("WHATSAPP_API_VERSION", false) || "v22.0";
  const accessToken = env("WHATSAPP_ACCESS_TOKEN");
  const phoneNumberId = env("WHATSAPP_PHONE_NUMBER_ID");
  const verifyToken = env("WHATSAPP_VERIFY_TOKEN");
  const backendBase = process.env.BACKEND_BASE_URL || "http://127.0.0.1:3001";
  const testRecipient = process.env.WHATSAPP_TEST_TO || "";

  const checks = [];

  const health = await requestJson(`${backendBase}/health`);
  checks.push({ check: "backend_health", ok: health.status === 200 && health.body?.ok === true, details: health.body });

  const verify = await requestJson(`${backendBase}/webhook?hub.mode=subscribe&hub.verify_token=${encodeURIComponent(verifyToken)}&hub.challenge=12345`);
  checks.push({ check: "webhook_verify", ok: verify.status === 200 && String(verify.body) === "12345", details: verify.body });

  const profile = await requestJson(`https://graph.facebook.com/${apiVersion}/${phoneNumberId}`, {
    method: "GET",
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  checks.push({ check: "meta_credentials", ok: profile.status === 200, details: profile.body });

  if (testRecipient) {
    const send = await requestJson(
      `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
      },
      {
        messaging_product: "whatsapp",
        to: testRecipient,
        type: "text",
        text: { body: "VoltOS live WhatsApp test: backend connection OK." },
      }
    );
    checks.push({ check: "meta_send_message", ok: send.status === 200, details: send.body });
  } else {
    checks.push({ check: "meta_send_message", ok: false, details: "Set WHATSAPP_TEST_TO to run real outbound delivery test." });
  }

  const summary = {
    ok: checks.every((item) => item.ok),
    passed: checks.filter((item) => item.ok).length,
    total: checks.length,
    checks,
  };

  console.log(JSON.stringify(summary, null, 2));
  if (!summary.ok) process.exitCode = 1;
}

run().catch((error) => {
  console.error(JSON.stringify({ ok: false, error: error instanceof Error ? error.message : String(error) }, null, 2));
  process.exit(1);
});
