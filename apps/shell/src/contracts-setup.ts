import { configureContracts } from '@mp/contracts';
import * as Sentry from '@sentry/react';

/**
 * The shell owns contract reporting: a console warning and a Sentry breadcrumb (design.md 3.7).
 * The breadcrumb carries the event name and reason, never the payload, which may hold PII.
 */
export function setupContracts(): void {
  configureContracts({
    onInvalid: (violation) => {
      console.warn(`[contracts] ${violation.message}`, violation);
      Sentry.addBreadcrumb({
        category: 'contracts',
        level: 'warning',
        // Event name and reason only: the Zod message can quote the rejected value.
        message: `Invalid ${violation.event} (${violation.direction}): ${violation.reason}`,
        data: {
          event: violation.event,
          direction: violation.direction,
          reason: violation.reason,
        },
      });
    },
  });
}
