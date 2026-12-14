// Shared ESLint 10 flat config base for every package and app.
//
// Prettier compatibility: this config enables no formatting rules (ESLint 10 and
// typescript-eslint "recommended" ship none), so it cannot conflict with Prettier and
// needs no extra "eslint-config-prettier" package.
import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import simpleImportSort from 'eslint-plugin-simple-import-sort';
import tseslint from 'typescript-eslint';

import { boundariesRules } from './boundaries.mjs';

const TS_FILES = ['**/*.{ts,tsx,mts,cts}'];

export const baseConfig = defineConfig(
  globalIgnores([
    '**/dist/**',
    '**/.turbo/**',
    '**/coverage/**',
    '**/node_modules/**',
    // Deliberately wrong code, linted only by `pnpm lint:boundaries-check`.
    '**/boundaries-fixtures/**',
  ]),
  {
    linterOptions: { reportUnusedDisableDirectives: 'error' },
  },
  js.configs.recommended,
  {
    files: TS_FILES,
    extends: [...tseslint.configs.recommendedTypeChecked, ...tseslint.configs.stylisticTypeChecked],
    languageOptions: {
      parserOptions: { projectService: true },
    },
    rules: {
      // verbatimModuleSyntax needs `import type` for type-only imports.
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { prefer: 'type-imports', fixStyle: 'separate-type-imports' },
      ],
      '@typescript-eslint/no-import-type-side-effects': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      // `any` is allowed only with a comment that explains why (CLAUDE.md).
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
  {
    // Plain JavaScript files (config files) are not part of a tsconfig project.
    files: ['**/*.{js,mjs,cjs}'],
    extends: [tseslint.configs.disableTypeChecked],
  },
  {
    files: ['**/*.{ts,tsx,js,jsx,mjs}'],
    extends: [reactHooks.configs.flat.recommended],
  },
  {
    // Import hygiene: sorted and grouped imports and exports, no duplicate imports.
    files: ['**/*.{ts,tsx,js,jsx,mjs}'],
    plugins: { 'simple-import-sort': simpleImportSort },
    rules: {
      'simple-import-sort/imports': 'error',
      'simple-import-sort/exports': 'error',
      // `import type` next to `import` from the same module is the verbatimModuleSyntax style.
      'no-duplicate-imports': ['error', { allowSeparateTypeImports: true }],
    },
  },
  ...boundariesRules,
);
