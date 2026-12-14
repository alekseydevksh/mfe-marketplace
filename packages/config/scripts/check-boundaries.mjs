// `pnpm lint:boundaries-check`: proves that the boundary rules fire.
//
// A rule that silently stops working is worse than no rule. Each file in
// `boundaries-fixtures/` is deliberately wrong code (or, for `allowed-*` files,
// deliberately fine code). The first two lines say where the file pretends to live
// and which rule must report it:
//
//   // as: apps/header/src/fixture.ts
//   // expect: boundaries/dependencies      (or no-restricted-imports, or none)
//
// The fixture is linted as if it lived at the `as` path, so the rules classify it by
// location. Relative imports in a fixture are written for that pretend location and
// point at real files.
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { exit, stderr, stdout } from 'node:process';

import { ESLint } from 'eslint';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

import { baseConfig } from '../eslint/index.mjs';

const ROOT = resolve(import.meta.dirname, '../../..');
const FIXTURES = resolve(import.meta.dirname, '../boundaries-fixtures');
const KNOWN_RULES = new Set([
  'boundaries/dependencies',
  'no-restricted-imports',
  'no-restricted-syntax',
  'none',
]);

// The real shared config (the one every workspace re-exports), so removing the boundary rules
// from it makes this check fail. Only type-aware parsing is switched off, because the fixture
// paths do not exist on disk.
const eslint = new ESLint({
  cwd: ROOT,
  overrideConfigFile: true,
  overrideConfig: defineConfig(baseConfig, {
    files: ['**/*.ts'],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: { parserOptions: { projectService: false } },
  }),
});

// Only these rules are judged. Style rules (import order and so on) are not the point here.
const isBoundaryRule = (ruleId) =>
  ruleId.startsWith('boundaries/') ||
  ruleId === 'no-restricted-imports' ||
  ruleId === 'no-restricted-syntax';

const names = readdirSync(FIXTURES).filter((name) => name.endsWith('.fixture.ts'));
const failures = [];

if (names.length === 0) failures.push('No fixtures found in packages/config/boundaries-fixtures.');

for (const name of names) {
  const code = readFileSync(join(FIXTURES, name), 'utf8');
  const as = /^\/\/ as: (.+)$/m.exec(code)?.[1]?.trim();
  const expected = /^\/\/ expect: (.+)$/m.exec(code)?.[1]?.trim();

  if (!as || !expected || !KNOWN_RULES.has(expected)) {
    failures.push(`${name}: needs "// as: <path>" and "// expect: <rule | none>" header lines.`);
    continue;
  }

  const [result] = await eslint.lintText(code, { filePath: join(ROOT, as) });
  const reported = result.messages
    .filter((message) => message.ruleId === null || isBoundaryRule(message.ruleId))
    .map((message) => message.ruleId ?? `parse error: ${message.message}`);

  if (expected === 'none') {
    if (reported.length > 0)
      failures.push(`${name}: expected no problems, got ${reported.join(', ')}.`);
  } else if (!reported.includes(expected)) {
    failures.push(
      `${name}: expected ${expected} to report it, got ${reported.join(', ') || 'nothing'}.`,
    );
  }
}

if (failures.length > 0) {
  stderr.write(
    'Boundary check failed:\n' + failures.map((line) => `  - ${line}`).join('\n') + '\n',
  );
  exit(1);
}

stdout.write(`Boundary check passed: ${names.length} fixtures behave as expected.` + '\n');
