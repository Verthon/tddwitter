# Request log line

Created: 2026-11-19

## Goal

During an incident, one query over the logs answers a question that combines several facts about one request. Today the api has no request logging: only the startup line, env errors and `console.error` in `api/src/common/http/handleUnexpectedError.ts`.

**Done when:** the incident question from step 1 is answered by one filter over the api logs from a `docker compose up` run. Then delete this task file.

Background: canonical log line (Brandur Leach) and wide events (Charity Majors), `~/Projects/advisors/operations/` entries `canonical-log-line-per-request` and `golden-signals-or-wide-events`. Both are admitted, not reviewed.

## Next

1. [ ] Maintainer writes one incident question the logs must answer, for example "which requests were slower than 1 s, for which user, on which route?". Write it here before any code.
2. [ ] Check whether the current logs can answer it. Expected: no.
3. [ ] One Hono middleware: create an empty record at request start, let handlers add fields to it, write it as one line when the request ends (route, status, duration, user id if known, plus what step 1 needs). Unexpected errors go into the same line, not a separate one.
4. [ ] Run step 1's question as a filter over the output and record the command here.

## Open questions

- Format: logfmt (Brandur's default) or JSON (easier to query in most hosted log tools, Railway in D-002). Decide at step 3 and add a decision log entry.
- What must never go into the line: passwords, tokens, cookies, full request bodies.
