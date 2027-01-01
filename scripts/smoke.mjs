import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const PROJECT = "tddwitter-smoke";
const BASE = "http://127.0.0.1:8081";
const READY_ATTEMPTS = 30;
const REQUEST_TIMEOUT_MS = 10_000;
const COMPOSE_TIMEOUT_MS = 480_000;

process.env.SMOKE_DB_USER = "smoke";
process.env.SMOKE_DB_PASSWORD = randomBytes(16).toString("hex");

const compose = (...args) =>
  execFileSync(
    "docker",
    ["compose", "--project-name", PROJECT, "-f", "docker-compose.yml", "-f", "docker-compose.smoke.yml", ...args],
    {
      cwd: fileURLToPath(new URL("..", import.meta.url)),
      stdio: "inherit",
      timeout: COMPOSE_TIMEOUT_MS,
    },
  );

const interrupted = new AbortController();
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => interrupted.abort(new Error(`stopped by ${signal}`)));
}

const request = (path, { method = "GET", body, cookie } = {}) =>
  fetch(BASE + path, {
    method,
    headers: {
      ...(method === "POST" && { "Content-Type": "application/json" }),
      ...(cookie && { Cookie: cookie }),
    },
    body: body && JSON.stringify(body),
    signal: AbortSignal.any([interrupted.signal, AbortSignal.timeout(REQUEST_TIMEOUT_MS)]),
  });

const expectStatus = async (step, response, status) => {
  const text = await response.text();
  assert.equal(response.status, status, `${step}: expected ${status}, got ${response.status} ${text}`);
  console.log(`ok  ${step}`);
  return text;
};

const waitUntilReady = async () => {
  for (let attempt = 1; attempt <= READY_ATTEMPTS; attempt++) {
    const response = await request("/api/health").catch(() => null);
    if (response?.ok) return;
    await sleep(1000, undefined, { signal: interrupted.signal });
  }
  throw new Error("the app did not answer on /api/health through the web server");
};

const checkApp = async () => {
  const account = { email: "smoke@example.com", password: "correct horse battery staple" };
  const newAccount = { username: "smoke", ...account };

  const page = await expectStatus("the login page is served", await request("/login"), 200);
  assert.match(page, /<div id="root">/, "the login page is not the web app");

  const registered = JSON.parse(
    await expectStatus("a visitor registers", await request("/api/auth/register", { method: "POST", body: newAccount }), 201),
  );

  await expectStatus(
    "a wrong password is refused",
    await request("/api/auth/login", { method: "POST", body: { ...account, password: "not the password" } }),
    401,
  );

  const login = await request("/api/auth/login", { method: "POST", body: account });
  const cookie = login.headers.getSetCookie()[0]?.split(";")[0];
  await expectStatus("the right password logs in", login, 200);
  assert.match(cookie ?? "", /^__Host-session=.+/, "login set no session cookie");

  compose("restart", "--timeout", "2", "api");
  await waitUntilReady();

  const me = await expectStatus("the session is recognised after the api restarts", await request("/api/auth/me", { cookie }), 200);
  assert.deepEqual(JSON.parse(me), { id: registered.id, username: newAccount.username, email: account.email });

  await expectStatus("the timeline answers", await request("/api/timeline"), 200);

  await expectStatus("the user logs out", await request("/api/auth/logout", { method: "POST", cookie }), 204);
  await expectStatus("a copy of the old cookie is refused", await request("/api/auth/me", { cookie }), 401);
};

try {
  compose("up", "--build", "--detach", "--wait", "web");
  await waitUntilReady();
  await checkApp();
  console.log("Smoke OK");
} catch (error) {
  console.error(`Smoke failed: ${error.message}`);
  process.exitCode = 1;
  try {
    compose("logs", "--tail", "50");
  } catch {
    console.error("no container logs");
  }
} finally {
  compose("down", "--volumes", "--remove-orphans");
}
