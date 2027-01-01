# Agents

Read [GOAL.md](GOAL.md) first.

- Never read `.env*` files or `secrets/`. The user writes them; pre-commit blocks committing them.
- `pnpm check` (root) must be green before you call work done. It runs lint, type-check and tests for `api` and `web`.
- `api/`: Hono + postgres.js. Rules: [docs/architecture/api/](docs/architecture/api/building-blocks.md).
- `web/`: React + MSW. Rules: [web/AGENTS.md](web/AGENTS.md).
- Features are spec-first: [docs/specs/README.md](docs/specs/README.md). After the maintainer's "ok" to the behaviour, the agent does everything until the PR is ready to merge and gives them no commands. The `implementer` agent writes the code.
- Current technical rules live only in [docs/architecture/](docs/architecture/README.md) and the package `AGENTS.md` files. Look there before you say a rule is missing or propose a new one. Changing a rule means replacing the old text everywhere, as that page says.
- How-tos live in on-demand skills, which link to the rules. See [docs/architecture/agent-context.md](docs/architecture/agent-context.md).
- Ongoing work and its next steps: `docs/tasks/`. A task never holds a decision: move it to its home first. Delete a task file once all its steps are done; git history keeps the details.
- Why a choice with a real alternative was made: append to [docs/decision-log.md](docs/decision-log.md), never edit old entries. It is history, not the current rule.
- Trunk-based via short-lived PRs: no direct pushes to `main`. One branch per same-day slice of work, opened with `pnpm pr:open` (it takes the arguments of `gh pr create` and requests the CodeRabbit review), merged by the maintainer once `Check` is green, then deleted. Split multi-day specs and tasks into several branches. Automated review comments are advisory. Commit messages and PR bodies explain why. See [docs/adr/0001](docs/adr/0001-trunk-based-development.md).
- After opening a PR, wait for the `Check` run and the review comments, handle both, and report the result: `gh pr checks <pr> --watch`. If red, `gh run view <id> --log-failed` and fix it on the branch before merging. Request a review of later pushes with `pnpm pr:review`.
