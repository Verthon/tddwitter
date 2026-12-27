# Agent context

Purpose: agents load only the context a task needs. Always-loaded files stay small. Know-how loads on demand.

## Rules

- Agreed rules (what must be true) live in `docs/architecture/` and the package `AGENTS.md` files. They are the single source that specs, `implement-spec` and reviews check against. Never move a rule into a skill.
- Know-how (how to do it with a library or tool) lives in a skill: `.agents/skills/<name>/`, symlinked as `.claude/skills/<name>`. Skills link to the rules and never contradict them. A skill that suggests a rule change raises it as a proposal for the user.
- `SKILL.md` stays lean: when to use it, links to the code that shows it, pitfalls, verified behaviour. Longer material goes into `references/*.md`, linked from `SKILL.md`.
- The frontmatter `description` is always in context, so it gets one or two sentences that name the files or tasks it triggers on. A vague description means the skill never loads.
- A skill holds a code example only if `pnpm gen` cannot generate the code and no real file in the repo shows it. Otherwise link the real file by its path and name the function or test to look at, or name the `pnpm gen` command. Remove an example once real code shows the same thing. Not checked.
- Do not link code that a rule lists as a deviation or an exception. If that is the only real file, keep the example. Not checked.
- A repo path in a skill, in backticks or as a relative link, exists: `scripts/check-docs.mjs`. The function or test name next to it: not checked.
- An example that stays is run once in this repo before it goes in (temporary spec, run, delete), with the real imports and helpers and the pinned versions from `package.json`. Not checked. A dependency upgrade means re-checking the skill.
- `scripts/check-recipes.mjs` (in `pnpm check`) type-checks every `ts` and `tsx` block: imports, names and call signatures. It does not run them. Close every tag in a block. A block with relative imports names its folder on the fence: `ts in=api/src/auth/route`.
- A `pnpm` command in a guide works from the repo root, or from `web/` in a file under `web/`. Checked by `scripts/check-docs.mjs`.
- Claims from web research name their source in a `Sources` section. Official docs first.
- Point to a skill with one line from the closest `AGENTS.md` or architecture index. Don't inline its content there.
- Agents use skills instead of Context7, MCP doc lookups or external `llms.txt` files. A missing how-to is a task for `docs/tasks/agent-skills.md`, not a reason to browse.

## Layout

```
.agents/skills/<name>/
  SKILL.md
  references/<topic>.md
.claude/skills/<name> -> ../../.agents/skills/<name>
```

Reference: `.agents/skills/implement-spec/`.
