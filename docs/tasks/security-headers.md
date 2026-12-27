# Security headers

Created: 2026-11-22

## Goal

Every response from the composed stack carries the security headers it needs, and a check fails when one goes missing. A missing header breaks nothing visible, so only a test notices.

**Done when:** a CI job asserts the headers on `/`, a deep SPA path, `/api/health` and a 404, and it went red before the nginx change and green after. Then delete this task file and tick `docs/tasks/deploy-ready.md` step 5.

Background, all unreviewed by the maintainer:
- `~/Projects/advisors/security/research/raw/2026-11-04-backend.md` section 6: which headers, which layer, traps, audit check.
- `~/Projects/advisors/security/research/raw/2026-11-02-security.md`: strict CSP, report-only rollout, Trusted Types.
- Entries `security/nginx-add-header-inheritance` and `security/nonce-csp-forces-dynamic-rendering` (admitted, not reviewed).
- Finding 5 in `~/Projects/advisors/research/tddwitter-audit-2026-11-04.md`.

## Next

1. [ ] Red first: a script that runs `curl -sI` against the composed stack on `/`, a deep SPA path, `/api/health` and a 404, and fails on any missing header from step 2, or when `/api/health` lacks `Cache-Control: no-store` (step 4). Run it in a new job in `.github/workflows/check.yml`.
   - The api accepts secrets only as files (`api/src/infra/env.ts`), so the job needs throwaway secret files.
   - Commit the failing run's output in the PR body as proof that it was red.
2. [ ] Document headers in nginx, from one `web/nginx/security-headers.conf`, `include`d in `server` and in every `location` that sets its own `add_header`:
   - `X-Content-Type-Options: nosniff`
   - `Referrer-Policy: strict-origin-when-cross-origin`
   - `Permissions-Policy`
   - CSP with `frame-ancestors` (step 3)
   - every `add_header` with `always`, or the headers are missing on 4xx and 5xx
   - no `X-XSS-Protection` (or `0`)
3. [ ] CSP:
   - Ship as `Content-Security-Policy-Report-Only` first, then enforce. Do not leave it report-only.
   - Strict CSP (nonce or hash plus `strict-dynamic`) is the research default. Nonces need per-request HTML, which a static Vite build served by nginx does not have, so compare hash-based against `script-src 'self'`. Add a decision log entry.
   - Run the app in Chromium under the enforced policy and check the console for violations.
4. [ ] Api responses: `Cache-Control: no-store`, `nosniff`, `frame-ancestors 'none'`. Pick one layer per header (Hono middleware or nginx `location /api/`) and add a decision log entry.
5. [ ] HSTS: set by whatever ends TLS. On Railway (D-002) that is probably the platform, not nginx. Decide during the deploy-ready rehearsal. Start without `preload`: it is hard to undo.

## Open questions

- Linter: the advisors research found no lint rule. gixy (`add_header_redefinition` check) is a candidate from memory, not verified, and its maintenance state is unknown. Check before adding it; the step 1 test is the real guard either way.
- nginx 1.29.3 adds `add_header_inherit`, which changes the inheritance trap. Check which nginx version `web/Dockerfile` pulls before relying on it.
- Trusted Types (`require-trusted-types-for 'script'`) is Baseline 2026. Later, after CSP is enforced.
