import type { RemoteModuleId, RemoteModules } from '@mp/contracts/remotes';

/** A load failure of a remote: fetch error, bad manifest, or an exposed module with the wrong shape. */
export class RemoteLoadError extends Error {
  override readonly name = 'RemoteLoadError';

  constructor(
    readonly remoteId: string,
    cause: unknown,
  ) {
    super(`Could not load remote module "${remoteId}": ${describe(cause)}`, { cause });
  }
}

function describe(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

const EXOTIC_COMPONENT_TYPES = [
  Symbol.for('react.memo'),
  Symbol.for('react.forward_ref'),
  Symbol.for('react.lazy'),
];

/** A React component is a function (class or function component) or a memo, forwardRef or lazy object. React elements are not components. */
function isComponent(value: unknown): boolean {
  return (
    typeof value === 'function' ||
    (isObject(value) && EXOTIC_COMPONENT_TYPES.includes(value.$$typeof as symbol))
  );
}

const SHAPE_CHECKS: Record<RemoteModuleId, (mod: Record<string, unknown>) => boolean> = {
  'header/Header': (mod) => isComponent(mod.default),
  'header/DebugCrash': (mod) => isComponent(mod.default),
  'catalog/DebugCrash': (mod) => isComponent(mod.default),
  'cart/DebugCrash': (mod) => isComponent(mod.default),
  'catalog/Routes': (mod) => isComponent(mod.default),
  'cart/Routes': (mod) => isComponent(mod.default),
  'cart/CartService': (mod) => typeof mod.init === 'function',
  'cart/CartStore': (mod) => isObject(mod.cartStore),
  'catalog/mocks': (mod) => Array.isArray(mod.handlers),
  'cart/mocks': (mod) => Array.isArray(mod.handlers),
};

/**
 * Checks that a loaded module matches the shape declared in `@mp/contracts/remotes`.
 * A mismatch is a load error, so the boundary shows the fallback instead of crashing later
 * (shell spec, Invalid module shape). The check is shallow on purpose: it does not call the module.
 */
export function assertModuleShape<K extends RemoteModuleId>(
  id: K,
  mod: unknown,
): asserts mod is RemoteModules[K] {
  const check = SHAPE_CHECKS[id] as ((mod: Record<string, unknown>) => boolean) | undefined;
  if (!isObject(mod) || !check?.(mod)) {
    throw new RemoteLoadError(id, new Error('the exposed module does not match its contract'));
  }
}
