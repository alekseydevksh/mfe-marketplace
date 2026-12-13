# openspec/

A spec-driven layout inspired by [OpenSpec](https://github.com/Fission-AI/OpenSpec). It works with plain files, without the OpenSpec CLI. The idea: agree on **what** to build and **why** before any code is written, then let the agent implement it step by step against that spec.

```
openspec/
├─ README.md                      this file
├─ project.md                     purpose, stack summary, conventions, glossary
├─ WORKFLOW.md                    how the agent works: loop, Step Report, git rules
├─ specs/                         required behavior, per capability (the "what")
│  ├─ shell/spec.md
│  ├─ header/spec.md
│  ├─ catalog/spec.md
│  ├─ cart/spec.md
│  ├─ mock-api/spec.md
│  ├─ contracts/spec.md
│  └─ ci/spec.md
└─ changes/
   └─ build-marketplace/          the one big change this repo implements
      ├─ proposal.md              why we are doing this, scope, non-goals
      ├─ design.md                architecture, decisions, gotchas, decision log
      └─ tasks.md                 the checklist the agent ticks
```

## Reading order

1. `project.md`
2. `changes/build-marketplace/proposal.md`
3. `changes/build-marketplace/design.md`
4. `specs/*/spec.md`
5. `changes/build-marketplace/tasks.md`

## How the pieces relate

- `specs/` describe the behavior the finished system must have. They are written as requirements with scenarios, and every scenario gets a test in the step that implements it.
- `design.md` explains how the system is built and **why each technology and pattern was chosen**, so a new developer or an agent understands the intent and not only the result.
- `tasks.md` turns both into ordered steps with checkboxes. Each step ends with a report and a human commit.
- When all steps are done, the contents of `changes/build-marketplace/` can be moved to `changes/archive/` (the OpenSpec convention) and `specs/` stays as the current truth.

## Rules for changing these files

- Behavior changes: edit the matching `spec.md` first, then the code.
- Technology or architecture changes: add an entry to the "Decision log" in `design.md`, and an ADR in `docs/adr/` once the step that creates it exists.
- Do not delete ticked tasks. History is part of the value.
