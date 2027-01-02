# Current rules

This folder and the package `AGENTS.md` files hold the technical rules that apply now. Every other file links here and does not repeat a rule.

| Question | Only home |
|---|---|
| What does the app do for its user? | `docs/requirements/` |
| How do we build it now? | this folder, `web/AGENTS.md` |
| What exactly does an endpoint accept and answer? | `contract/`, locked tests |
| Why did we choose it? | `docs/decision-log.md`, as history. Never take a current rule from it |
| What are we doing next? | `docs/tasks/`. It may propose a rule, never hold one |
| How does a library work? | skills. They link to a rule, and their code follows it |

A spec with status `done` is history. The contract and the locked tests say what is true.

## When a decision is made or changed

It is done when all four are true:

1. The rule is written in its home, in place of the old one.
2. The old rule is gone from every other file, or replaced by a link. Search for its words, also in skills, `GOAL.md` and lint messages.
3. The rule names its check, or says "not checked". A part without code says "not built".
4. The reason is a new entry in `docs/decision-log.md`.

A decision made in chat is not made until this is done.

## Pages

| Topic | Page |
|---|---|
| Api: which block to use | [api/building-blocks.md](api/building-blocks.md) |
| Web: requests, queries, mutations | [web/data-layer.md](web/data-layer.md) |
| Web: what the user sees when something fails | [web/errors.md](web/errors.md) |
| Where tests live and what they run against | [testing.md](testing.md) |
| Packages: vulnerabilities and updates | [dependencies.md](dependencies.md) |
| What agents load, and when | [agent-context.md](agent-context.md) |
