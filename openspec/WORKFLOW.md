# Workflow: how the agent works in this repository

This is the process for every step. It is deliberately slow and reviewable. The goal is a project where each change is small, explained and approved by the human before it is committed.

## Principles

1. **Spec first.** Behavior is defined in `openspec/specs/`, design in `design.md`. Code follows them. If code and spec must differ, change the spec explicitly.
2. **One step, then stop.** The agent never chains steps.
3. **The human owns commits.** The agent creates the step branch, but never stages, commits, pushes, tags or opens pull requests. It proposes the exact text and commands; the human runs them.
4. **Evidence over claims.** A checkbox is ticked only after the check was actually run.
5. **Stay traceable.** Every non-obvious choice is traceable to a decision in `design.md` or a new decision-log entry.

## The loop (for every step)

### 1. Orient

- Read `CLAUDE.md`, `project.md`, `design.md`, the specs the step lists under "Reads", and the step in `tasks.md`.
- Run `git status` and `git log --oneline -n 10` (read-only). If the previous step's commit is visible in `git log`, tick its "Committed by human" box. If there are uncommitted changes from the previous step, stop and tell the human.
- If this is the first run, the current step is Step 0.
- Create the step branch from `main` (`git switch -c step/NN-slug`, name from `tasks.md`) before you change any file. If you are not on `main` or the branch already exists, stop and tell the human.

### 2. Plan (short)

Before changing files, write a plan of 3 to 8 lines: which files you will create or change and in which order, and any question you need answered first. For ambiguous or risky steps, wait for the human's "ok". Steps marked `Plan mode: yes` in `tasks.md` must be planned in plan mode: present the plan, wait for approval, then implement. For routine steps, continue.

### 3. Implement

- Only what the current step lists. No bonus features, no refactors of earlier steps unless the step says so.
- Check the official docs for every library you configure. Prefer the latest stable versions pinned in `docs/stack-verification.md` (from Step 0).
- Keep the diff reviewable. Prefer several small files over one huge file.

### 4. Verify

- Run the CI-equivalent commands that exist at this point: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, and later `pnpm lint:boundaries-check` and `pnpm e2e`.
- **Scenarios become tests.** List the `#### Scenario` blocks in the specs this step touches. Each one must have a test written in this step, named after the scenario. In the report, show the mapping (scenario to test file). A scenario that cannot be tested yet is listed with the later step that will cover it.
- A Stop hook (`.claude/hooks/verify.sh`) re-runs the existing CI-equivalent scripts when you try to finish and blocks the turn if one fails. It is a safety net, not a substitute for running the checks yourself.
- Run the app and check the step's "Done when" items by hand where they describe behavior. For UI behavior, say exactly what you ran and saw, and what you could not check.
- If a check fails, fix it. If you cannot, report it honestly. Never weaken or skip a check to make it pass.

### 5. Update `tasks.md`

- Tick the boxes for the items you verified. Leave the rest unticked and say why in the report.
- Do not rewrite or delete existing items. If an item turned out wrong, add a note under it.
- Update the "Current step" line at the top.
- Do not tick "Committed by human". That happens at the start of the next step.

### 6. Report and STOP

Print the Step Report (format below) and stop. Do not continue until the human replies.

### 7. After feedback

- "OK, continue": go to the next step (loop from 1).
- Change requests: apply them, re-verify, print an updated Step Report (marked "Revision 2"), and stop again.
- Questions: answer them, do not change files unless asked.

## Step Report format

Keep the report scannable. Use exactly these sections.

```
## Step N report: <title>

### What was done
1. <what was done, one line each>
2. ...

### Changed files
- <path>: <create | change | delete>, <one-line purpose>

### Checks
| Command or check | Result |
|---|---|
| Spec scenarios covered by tests (scenario to test file) | ... |
| pnpm lint | ok |
| pnpm typecheck | ok |
| ... | ... |
(also list checks that were skipped and why)

### Deviations from the spec or docs
- <deviation, reason, what docs said> (or "none")

### What to check manually
1. <concrete action and expected result>
2. ...

### Risks and questions
- <open questions, assumptions, things that may break later> (or "none")

### Review before commit
Run `/code-review` on the working tree (a fresh context reviews the diff; the author does not review its own work). Fix real findings, then commit.

### Proposed git commands (I only created the branch)
branch:  step/NN-slug
commit:  <type(scope): subject>

<optional body, wrapped at 72 chars, explaining the why>

git add -A
git commit -m "<subject>" -m "<body>"
git push -u origin step/NN-slug

### Pull request text
Title: <same as commit subject>
Body: <what and why, link to the step, how it was verified>

### Next step
Step N+1: <title>. Say "continue" once you have committed, or tell me what to change.
```

## Commit message rules

- Conventional Commits: `type(scope): subject`. Types: `feat`, `fix`, `docs`, `test`, `ci`, `chore`, `refactor`, `perf`, `build`.
- Subject in imperative mood, lowercase, no trailing period, at most 72 characters.
- The proposed message must describe what **actually** changed, not just the step title. Start from the suggestion in `tasks.md` and adjust.
- Body (optional): the why, and any deviation from the spec.
- One step is one commit. If the diff is large and has natural parts, say so and offer a split, but still propose one default message.

## Deviations and new decisions

- If the docs contradict the spec, or a library does not behave as assumed: follow the docs, keep the change minimal, and list it under "Deviations from the spec or docs".
- If you want a dependency or pattern that is not in `design.md`, stop and ask first. Provide: why it is needed, the alternatives, the cost.
- Once the human agrees, add an entry to the "Decision log" in `design.md` in the same step (date, decision, reason, alternatives).

## Stack analysis rule

Step 0 verifies the chosen stack against current reality (versions, compatibility, known issues) before any product code exists. The outcome is `docs/stack-verification.md`. Later steps must use the versions and findings recorded there. If a later step finds a conflict with that document, report it and propose an update.

## What the agent must not do

- Run `git add`, `commit`, `push`, `tag`, `reset`, `rebase`, `merge`, `stash`, `clean`, delete branches, force a branch switch, or use `gh pr` and `gh release`. Creating and switching branches is allowed, for the current step only.
- Continue to the next step without the human's go-ahead.
- Tick a checkbox for work that was not run or verified.
- Disable, skip or loosen a lint rule, a test, a CI check or the Stop hook to get green.
- Commit or print secrets. Read `.env*` files.
- Install packages that are not in `design.md` without asking.
- Rewrite history of `tasks.md` (deleting or reordering ticked items).

## Human cheat sheet

For every step:

```
# the agent already created the step branch; run /code-review in Claude Code first, fix real findings
git add -A
git commit -m "..."             # message from the report
git push -u origin step/NN-slug
gh pr create --fill             # or open the PR on GitHub, paste the text from the report
# wait for CI to be green, review the PR, squash or rebase merge, then:
git switch main && git pull
```

Then tell the agent to continue.

## Definition of done for a step

- All implementation items for the step are ticked.
- All "Verify" items are ticked, with the commands actually run.
- `tasks.md` is updated and the "Current step" line is correct.
- The Step Report was printed with a proposed commit message and PR text.
- The human reviewed, committed and CI is green.
