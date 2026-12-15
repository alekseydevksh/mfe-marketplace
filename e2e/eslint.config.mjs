import { baseConfig } from '@mp/config/eslint';
import { defineConfig, globalIgnores } from 'eslint/config';

// `.build` holds copies of the production builds (generated, not source).
export default defineConfig(
  globalIgnores(['.build/**', 'playwright-report/**', 'test-results/**']),
  baseConfig,
  {
    // The two Node scripts run outside the browser and use these globals.
    files: ['scripts/**/*.mjs'],
    languageOptions: {
      globals: { console: 'readonly', process: 'readonly', URL: 'readonly' },
    },
  },
);
