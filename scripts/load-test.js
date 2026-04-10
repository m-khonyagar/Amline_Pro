/**
 * k6 Load Test - Amline Platform
 * اجرا: k6 run scripts/load-test.js
 * نصب k6: https://k6.io/docs/getting-started/installation/
 */
import http from "k6/http";
import { sleep, check, group } from "k6";
import { Rate, Trend, Counter } from "k6/metrics";

// ─── Custom metrics ───────────────────────────────────────────────────────────
const errorRate = new Rate("errors");
const authLatency = new Trend("auth_latency");
const contractLatency = new Trend("contract_latency");
const walletLatency = new Trend("wallet_latency");

// ─── Test config ──────────────────────────────────────────────────────────────
const BASE_URL = __ENV.BASE_URL || "http://localhost:8000";

export const options = {
  stages: [
    { duration: "30s", target: 50 },    // ramp up به 50 کاربر
    { duration: "1m",  target: 200 },   // افزایش به 200
    { duration: "2m",  target: 500 },   // spike به 500
    { duration: "1m",  target: 200 },   // کاهش
    { duration: "30s", target: 0 },     // ramp down
  ],
  thresholds: {
    http_req_duration: ["p(95)<500"],   // 95% درخواست‌ها زیر 500ms
    http_req_failed:   ["rate<0.01"],   // کمتر از 1% خطا
    errors:            ["rate<0.05"],
  },
};

// ─── Helpers ──────────────────────────────────────────────────────────────────
function getToken() {
  // Send OTP
  http.post(`${BASE_URL}/api/v1/auth/send-otp`,
    JSON.stringify({ mobile: "09100000000" }),
    { headers: { "Content-Type": "application/json" } }
  );

  // Verify OTP (dev mode: code=111111)
  const t0 = Date.now();
  const res = http.post(`${BASE_URL}/api/v1/auth/verify-otp`,
    JSON.stringify({ mobile: "09100000000", code: "111111" }),
    { headers: { "Content-Type": "application/json" } }
  );
  authLatency.add(Date.now() - t0);

  check(res, { "auth 200": (r) => r.status === 200 }) || errorRate.add(1);
  return res.json("access_token");
}

// ─── Main scenario ────────────────────────────────────────────────────────────
export default function () {
  const headers = { "Content-Type": "application/json" };

  // ─── Health check (no auth) ───────────────────────────────────────────────
  group("health", () => {
    const res = http.get(`${BASE_URL}/health`);
    check(res, {
      "health 200": (r) => r.status === 200,
      "health ok":  (r) => r.json("status") === "ok",
    }) || errorRate.add(1);
  });

  sleep(0.5);

  // ─── Auth flow ────────────────────────────────────────────────────────────
  let token;
  group("auth", () => {
    token = getToken();
    check({ token }, { "token exists": (t) => t.token && t.token.length > 10 });
  });

  if (!token) { sleep(1); return; }

  const authHeaders = { ...headers, Authorization: `Bearer ${token}` };

  sleep(0.5);

  // ─── Contracts ────────────────────────────────────────────────────────────
  group("contracts", () => {
    const t0 = Date.now();
    const list = http.get(`${BASE_URL}/api/v1/contracts`, { headers: authHeaders });
    contractLatency.add(Date.now() - t0);
    check(list, { "contracts 200": (r) => r.status === 200 }) || errorRate.add(1);
  });

  sleep(0.5);

  // ─── Wallet ───────────────────────────────────────────────────────────────
  group("wallet", () => {
    const t0 = Date.now();
    const bal = http.get(`${BASE_URL}/api/v1/wallet/balance`, { headers: authHeaders });
    walletLatency.add(Date.now() - t0);
    check(bal, { "wallet 200": (r) => r.status === 200 }) || errorRate.add(1);
  });

  sleep(1);
}

// ─── Summary ──────────────────────────────────────────────────────────────────
export function handleSummary(data) {
  return {
    "scripts/load-test-result.json": JSON.stringify(data, null, 2),
    stdout: `
=== Amline Load Test Summary ===
RPS:           ${Math.round(data.metrics.http_reqs.values.rate)} req/s
P95 Latency:   ${Math.round(data.metrics.http_req_duration.values["p(95)"])}ms
P99 Latency:   ${Math.round(data.metrics.http_req_duration.values["p(99)"])}ms
Error Rate:    ${(data.metrics.http_req_failed.values.rate * 100).toFixed(2)}%
Total Requests:${data.metrics.http_reqs.values.count}
`,
  };
}
