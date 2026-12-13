import { z } from 'zod';

import {
  type EmitPayload,
  EVENT_PREFIX,
  type EventName,
  type EventPayload,
  eventRegistry,
} from './registry';
import { ContractError, type ContractViolation, reportViolation } from './violations';

// Rsbuild and Vitest replace `process.env.NODE_ENV` at build time. The literal expression
// must stay as written for that replacement to work.
function isProduction(): boolean {
  try {
    return process.env.NODE_ENV === 'production';
  } catch {
    // `process` does not exist and nothing replaced the expression. Production behavior
    // never throws, so it is the safe default.
    return true;
  }
}

type VersionSchemas = Record<number, z.ZodType>;

function versionsOf(name: EventName): VersionSchemas {
  return eventRegistry[name].versions;
}

/**
 * Validates `payload` and dispatches `mp:<name>` on `window` with `detail = { v, ...payload }`.
 *
 * Invalid payload: in development it throws a `ContractError` and dispatches nothing.
 * In production it dispatches nothing and calls `onInvalid`.
 */
export function emit<N extends EventName>(name: N, payload: EmitPayload<N>): void {
  const entry = eventRegistry[name];
  const schema = versionsOf(name)[entry.current];
  if (!schema) {
    throw new Error(`[contracts] ${name} has no schema for its current version ${entry.current}`);
  }

  const result = schema.safeParse(payload);
  if (!result.success) {
    const violation: ContractViolation = {
      event: name,
      direction: 'emit',
      reason: 'invalid-payload',
      version: entry.current,
      message: `Invalid payload for "${name}" (v${entry.current}):\n${z.prettifyError(result.error)}`,
    };
    if (isProduction()) {
      reportViolation(violation);
      return;
    }
    throw new ContractError(violation);
  }

  window.dispatchEvent(
    new CustomEvent(`${EVENT_PREFIX}${name}`, {
      detail: { v: entry.current, ...(result.data as object) },
    }),
  );
}

/**
 * Subscribes to `mp:<name>`. Every incoming event is validated. Invalid events are dropped
 * and reported through `onInvalid`. Returns the unsubscribe function.
 */
export function on<N extends EventName>(
  name: N,
  handler: (payload: EventPayload<N>) => void,
): () => void {
  const type = `${EVENT_PREFIX}${name}`;
  const versions = versionsOf(name);

  const listener = (event: Event): void => {
    const detail: unknown = (event as CustomEvent<unknown>).detail;

    if (typeof detail !== 'object' || detail === null || !('v' in detail)) {
      reportViolation({
        event: name,
        direction: 'receive',
        reason: 'invalid-envelope',
        message: `Event "${name}" has no envelope: expected detail { v, ...payload }.`,
      });
      return;
    }

    const schema = Number.isInteger(detail.v) ? versions[detail.v as number] : undefined;
    if (!schema) {
      reportViolation({
        event: name,
        direction: 'receive',
        reason: 'unknown-version',
        version: detail.v,
        message: `Event "${name}" has unknown version ${String(detail.v)}. Known: ${Object.keys(versions).join(', ')}.`,
      });
      return;
    }

    const result = schema.safeParse(detail);
    if (!result.success) {
      reportViolation({
        event: name,
        direction: 'receive',
        reason: 'invalid-payload',
        version: detail.v,
        message: `Invalid payload received for "${name}" (v${String(detail.v)}):\n${z.prettifyError(result.error)}`,
      });
      return;
    }

    handler(result.data as EventPayload<N>);
  };

  window.addEventListener(type, listener);
  return () => window.removeEventListener(type, listener);
}
