import { configureContracts } from '@mp/contracts';

/** The shell owns contract reporting. A Sentry breadcrumb is added in Step 17. */
export function setupContracts(): void {
  configureContracts({
    onInvalid: (violation) => {
      console.warn(`[contracts] ${violation.message}`, violation);
    },
  });
}
