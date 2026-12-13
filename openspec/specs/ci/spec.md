# CI Specification

## Purpose

Every change is checked automatically on GitHub before it can reach `main`. CI runs the same commands a developer runs locally, so "green locally" and "green in CI" mean the same thing. The pipeline is introduced early (Step 3) and grows as the project does.

## Requirements

### Requirement: Triggers and efficiency
The workflow SHALL run on every pull request and on pushes to `main`. A newer run on the same branch or PR SHALL cancel the older one (`concurrency`). Dependencies SHALL be cached (pnpm store). Turborepo caching SHALL be used where it is safe.

#### Scenario: Pull request
- **WHEN** a pull request is opened or updated
- **THEN** the verification jobs run and report their status on the PR

### Requirement: Verification job
A `verify` job SHALL run, in this order: install with a frozen lockfile, `lint`, `typecheck`, `test`, `build`. It SHALL fail on any non-zero exit. From the boundaries step on, it SHALL also run `lint:boundaries-check`.

#### Scenario: Lint error
- **WHEN** a pull request introduces a lint error
- **THEN** the `verify` job fails and the PR cannot be merged

### Requirement: End-to-end job
Once Playwright exists (Step 20), an `e2e` job SHALL build the apps, run `pnpm e2e` and upload the Playwright report as an artifact on failure.

#### Scenario: Broken flow
- **WHEN** a change breaks adding an item to the cart
- **THEN** the `e2e` job fails and the report artifact is available

### Requirement: Changeset check
Once Changesets exists (Step 18), a job SHALL fail pull requests that change an app or package without a changeset, unless the change is documentation or CI only.

#### Scenario: Missing changeset
- **WHEN** a PR changes `packages/contracts` without a changeset
- **THEN** the changeset check fails

### Requirement: Least privilege and secrets
Workflows SHALL declare minimal `permissions` (read-only by default). Pull requests from forks SHALL NOT receive secrets. Secrets (Sentry token) SHALL be used only in jobs that need them and only on `main` or manual runs. Third-party actions SHALL be pinned to a major version or a commit SHA.

#### Scenario: Fork PR
- **WHEN** a pull request comes from a fork
- **THEN** no job in it can read repository secrets

### Requirement: Dependency hygiene
The repository SHALL have Dependabot configured for npm (grouped, weekly) and for GitHub Actions. Dependency updates arrive as pull requests that go through the same CI.

#### Scenario: Update PR
- **WHEN** Dependabot opens an update PR
- **THEN** the same checks run on it

### Requirement: Required checks and review (human configured)
The `main` branch SHALL be protected: changes only through pull requests, required status checks (`verify`, and later `e2e` and the changeset check), branches up to date before merging, no force pushes. These are GitHub settings that the human enables after the first green run. `docs/ci.md` SHALL list them exactly.

#### Scenario: Red CI
- **WHEN** a required check fails
- **THEN** the merge button is disabled

### Requirement: Pull request template
The repository SHALL have a pull request template with a checklist (CI green, tasks ticked, manual checks, no secrets, decision log updated, changeset added).

#### Scenario: New PR
- **WHEN** a PR is opened
- **THEN** the description is pre-filled with the checklist
