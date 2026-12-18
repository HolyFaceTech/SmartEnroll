import http from "k6/http";
import { check, sleep } from "k6";
import { Rate, Trend } from "k6/metrics";

const serverErrorRate = new Rate("http_5xx_rate");
const throttleRate = new Rate("http_429_rate");
const dashboardTrend = new Trend("dashboard_overview_ms");
const recycleBinTrend = new Trend("recycle_bin_ms");
const studentsTrend = new Trend("students_list_ms");

export const options = {
  stages: [
    { duration: "30s", target: 20 },  // Warm-up
    { duration: "1m", target: 100 },  // Normal SHS peak
    { duration: "1m", target: 200 },  // Heavy burst
    { duration: "30s", target: 0 },   // Ramp down
  ],
  thresholds: {
    http_5xx_rate: ["rate<0.01"],      // < 1% server errors
    http_req_duration: ["p(95)<1500"], // 95% of requests < 1.5s
  },
};

const BASE_URL = __ENV.BASE_URL || "http://smartenroll.test";
const ADMIN_TOKEN = __ENV.ADMIN_TOKEN || "";
const HEAD_TOKEN = __ENV.HEAD_TOKEN || "";
// Only enable UNIQUE_IP_HEADERS=1 in STAGING with TRUSTED_PROXIES=127.0.0.1
const UNIQUE_IP_HEADERS = __ENV.UNIQUE_IP_HEADERS === "1";

function buildHeaders(extra = {}) {
  const headers = { Accept: "application/json", ...extra };
  if (UNIQUE_IP_HEADERS) {
    const oct3 = Math.floor(__VU / 250) % 250;
    const oct4 = (__VU % 250) + 1;
    headers["X-Forwarded-For"] = `198.51.${oct3}.${oct4}`;
  }
  return headers;
}

function recordStatuses(res) {
  serverErrorRate.add(res.status >= 500);
  throttleRate.add(res.status === 429);
}

export default function () {
  // 1. Cached public reference endpoints
  const pollRes = http.get(`${BASE_URL}/api/public/maintenance-status`, {
    headers: buildHeaders(),
  });
  recordStatuses(pollRes);
  check(pollRes, { "maintenance 200/429": (r) => r.status === 200 || r.status === 429 });

  const settingsRes = http.get(`${BASE_URL}/api/public/settings`, {
    headers: buildHeaders(),
  });
  recordStatuses(settingsRes);
  check(settingsRes, { "settings 200/429": (r) => r.status === 200 || r.status === 429 });

  const strandsRes = http.get(`${BASE_URL}/api/public/strands`, {
    headers: buildHeaders(),
  });
  recordStatuses(strandsRes);
  check(strandsRes, { "strands 200/429": (r) => r.status === 200 || r.status === 429 });

  // 2. Public PII-protected enrollment status lookup (LRN + DOB from StagingVolumeSeeder)
  const sampleNum = ((__VU + __ITER) % 100) + 1;
  const lrn = `90${String(sampleNum).padStart(10, "0")}`;
  const statusRes = http.post(
    `${BASE_URL}/api/public/check-status`,
    JSON.stringify({ lrn, date_of_birth: "2009-05-10" }),
    { headers: buildHeaders({ "Content-Type": "application/json" }) },
  );
  recordStatuses(statusRes);
  check(statusRes, { "status lookup 200/404/429": (r) => [200, 404, 429].includes(r.status) });

  // 3. Authenticated Admin portal reads (VUs 1-5)
  if (ADMIN_TOKEN && __VU <= 5) {
    const adminHeaders = buildHeaders({ Authorization: `Bearer ${ADMIN_TOKEN}` });

    const dashRes = http.get(`${BASE_URL}/api/dashboard/overview?school_year=2026-2027`, {
      headers: adminHeaders,
    });
    recordStatuses(dashRes);
    if (dashRes.status === 200) dashboardTrend.add(dashRes.timings.duration);

    const binRes = http.get(`${BASE_URL}/api/recycle-bin?type=all&per_page=10`, {
      headers: adminHeaders,
    });
    recordStatuses(binRes);
    if (binRes.status === 200) recycleBinTrend.add(binRes.timings.duration);

    const logsRes = http.get(`${BASE_URL}/api/activity-logs?per_page=10`, {
      headers: adminHeaders,
    });
    recordStatuses(logsRes);
  }

  // 4. Authenticated Head portal reads (VUs 6-10)
  if (HEAD_TOKEN && __VU >= 6 && __VU <= 10) {
    const headHeaders = buildHeaders({ Authorization: `Bearer ${HEAD_TOKEN}` });

    const studentsRes = http.get(`${BASE_URL}/api/students?per_page=10`, {
      headers: headHeaders,
    });
    recordStatuses(studentsRes);
    if (studentsRes.status === 200) studentsTrend.add(studentsRes.timings.duration);

    const reqRes = http.get(`${BASE_URL}/api/staff/requests?per_page=10`, {
      headers: headHeaders,
    });
    recordStatuses(reqRes);
  }

  sleep(1);
}
