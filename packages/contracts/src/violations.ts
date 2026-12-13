import type { EventName } from './registry';

export type ViolationReason = 'invalid-envelope' | 'unknown-version' | 'invalid-payload';

/** A broken contract, reported through `onInvalid`. */
export interface ContractViolation {
  event: EventName;
  direction: 'emit' | 'receive';
  reason: ViolationReason;
  /** The envelope version found, when there was one. */
  version?: unknown;
  /** Human readable description, safe to log. */
  message: string;
}

/** Thrown by `emit` in development when a payload is invalid. */
export class ContractError extends Error {
  readonly violation: ContractViolation;

  constructor(violation: ContractViolation) {
    super(violation.message);
    this.name = 'ContractError';
    this.violation = violation;
  }
}

export interface ContractsConfig {
  /** Called for every violation. The shell uses it for a warning and a Sentry breadcrumb. */
  onInvalid: (violation: ContractViolation) => void;
}

const defaultOnInvalid: ContractsConfig['onInvalid'] = (violation) => {
  console.warn(`[contracts] ${violation.message}`, violation);
};

let config: ContractsConfig = { onInvalid: defaultOnInvalid };

/** Sets the violation reporter. Calling it without `onInvalid` restores the default. */
export function configureContracts(next: Partial<ContractsConfig> = {}): void {
  config = { onInvalid: next.onInvalid ?? defaultOnInvalid };
}

export function reportViolation(violation: ContractViolation): void {
  try {
    config.onInvalid(violation);
  } catch (error) {
    // A broken reporter must never break the app that triggered the violation.
    console.warn('[contracts] onInvalid threw while reporting a violation', error, violation);
  }
}
