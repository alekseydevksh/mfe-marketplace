# CLAUDE.md: mfe-marketplace

A marketplace storefront built as micro-frontends (pnpm + Turborepo, Rsbuild, Module Federation 2.0, React). It is built step by step by an AI agent under human review.

@openspec/project.md
@openspec/WORKFLOW.md

## Source of truth (read in this order)

1. `openspec/project.md`: purpose, stack summary, conventions (imported above)
2. `openspec/WORKFLOW.md`: how you work, what you report, what you must never do (imported above)
3. `openspec/changes/build-marketplace/design.md`: architecture, decisions and why each technology fits, contracts, known gotchas
4. `openspec/specs/*/spec.md`: required behavior per capability (what "correct" means)
5. `openspec/changes/build-marketplace/tasks.md`: **your task list**. The current step is the first one that is not fully ticked.

If these files disagree with each other, stop and ask. Do not pick silently.

## Hard rules

1. **One step at a time.** Do only the current step from `tasks.md`. Never start the next step on your own.
2. **Limited git.** You may create the branch of the current step (`git switch -c step/NN-slug` or `git checkout -b step/NN-slug`, from `main`, before you change files), switch to an existing branch with `git switch <name>`, and list branches (`git branch --list`, `--show-current`). Never use `checkout <ref> -- <path>`, forced or renaming forms (`-f`, `-B`, `-C`, `-m`, `-M`), or `git branch -d/-D`. Do not run `git add`, `commit`, `push`, `tag`, `reset`, `rebase`, `merge`, `stash` or `clean`, do not delete branches or force-switch, and do not use `gh pr` or `gh release`. The human stages, commits and pushes. Read-only git (`status`, `diff`, `log`, `show`) is fine.
3. **Stop after every step** and present the Step Report described in `openspec/WORKFLOW.md`, including a proposed branch name, commit message and PR text. Then wait.
4. **Tick checkboxes in `tasks.md` only for work you verified** by running it. Never tick on intention.
5. **Check current official docs before writing config** for Rsbuild, Module Federation, React Router, TanStack Query, Zustand, Zod, MSW, Sentry, Changesets, ESLint plugins, Vitest, Playwright, GitHub Actions. Training data may be outdated. If the docs differ from the spec, follow the docs and report it as a deviation.
6. **Do not add dependencies** that are not named in `design.md` without asking first. If you propose one, write a short justification: why, alternatives, cost.
7. **No secrets in the repository.** Tokens and DSNs come from environment variables. Never read or print `.env*` files.
8. **Ask when unsure.** A short question is cheaper than a wrong step.
9. **Every spec scenario becomes a test.** For each `#### Scenario` in the specs a step touches, write a test (Vitest, Testing Library or Playwright, as fits) in the same step, named after the scenario. If a scenario cannot be tested yet, say so in the Step Report and note which later step covers it.
10. **Plan mode for risky steps.** Steps marked `Plan mode: yes` in `tasks.md` start in plan mode: present the plan and wait for approval before changing files.
11. **Checks are enforced, not promised.** A Stop hook (`.claude/hooks/verify.sh`) runs the existing `lint`, `typecheck`, `test`, `build` and `lint:boundaries-check` scripts and blocks the turn if one fails. Never edit the hook, its settings entry or any check to get past it.

## Language

- Code, comments, documentation, commit messages, PR text, Step Reports and questions to the human: **English**.

## Commands

Some commands appear only after the step that creates them.

```
pnpm install
pnpm dev                       # all apps (shell :3000, header :3001, catalog :3002, cart :3003)
pnpm --filter @mp/<name> dev   # one app, standalone
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm lint:boundaries-check     # proves the boundary lint rules fire
pnpm e2e                       # Playwright against production builds
pnpm changeset                 # add a changeset
```

CI runs the same commands. A step is done only when they pass locally.

## Architecture rules (short version; full text in design.md)

- Apps never import from other apps. Cross-app communication goes only through: the shell, typed events from `@mp/contracts`, and URL search params.
- Every event is validated with Zod on emit and on receive.
- Only the shell owns routing, toasts, Sentry initialization and the MSW worker. Remotes do not call `Sentry.init`.
- `react`, `react-dom`, `react-router` and `msw` are shared singletons. Other libraries are bundled per remote on purpose.
- Money is integer cents. UI formatting goes through `Price` from `@mp/ui`.
- A failing remote must never break the shell. Every remote is rendered inside `RemoteBoundary`.

## Code conventions

- TypeScript strict. No `any` without a comment explaining why.
- Conventional Commits, scope = app or package (for example `feat(cart): ...`).
- Package scope `@mp/*`. Files `kebab-case`, React components `PascalCase`.
- CSS Modules and `--mp-*` design tokens. No hardcoded colors.
- Tests live next to the code (`*.test.ts(x)`). E2E tests live in `e2e/`.
- Keep changes small and focused on the current step.

## When a decision changes

If you must deviate from `design.md` (a library does not work as expected, the docs say otherwise), do not hide it. Stop, explain in the Step Report, and propose a new entry for the "Decision log" in `design.md`.
