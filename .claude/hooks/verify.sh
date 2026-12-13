#!/usr/bin/env bash
# Stop hook: before the agent can finish a turn, run the CI-equivalent checks
# that exist at this point. If one fails, exit 2 sends the output back to the
# agent, so it cannot report "done" on a red build.
#
# It does nothing when:
#   - the hook already forced a continuation once (avoids an endless loop),
#   - there is no package.json or no node_modules yet (before Step 1),
#   - only docs, specs or .claude files changed (nothing to verify),
#   - a script is not defined yet (the check is skipped, not failed).
#
# e2e is not run here: it is slow and runs in CI and in its own step.

input="$(cat)"
if printf '%s' "$input" | grep -Eq '"stop_hook_active"[[:space:]]*:[[:space:]]*true'; then
  exit 0
fi

cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
[ -f package.json ] || exit 0
[ -d node_modules ] || exit 0

changed="$(git status --porcelain -- . ':!openspec' ':!docs' ':!.claude' ':!*.md' 2>/dev/null)"
[ -n "$changed" ] || exit 0

has_script() {
  node -e 'const s=require("./package.json").scripts||{};process.exit(s[process.argv[1]]?0:1)' "$1"
}

for name in lint typecheck test build lint:boundaries-check; do
  has_script "$name" || continue
  if ! output="$(pnpm run "$name" 2>&1)"; then
    {
      echo "Stop hook: 'pnpm run $name' failed. Fix it before reporting the step as done."
      echo "Do not weaken or skip the check."
      echo "----- last 60 lines -----"
      printf '%s\n' "$output" | tail -n 60
    } >&2
    exit 2
  fi
done

exit 0
