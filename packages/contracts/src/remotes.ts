import type { RequestHandler } from 'msw';
import type { ComponentType } from 'react';

/** A module whose default export is a React component. */
export interface ComponentModule {
  default: ComponentType;
}

/** `cart/CartService`: headless module with logic and no UI (design D11). */
export interface CartServiceModule {
  /** Starts the service and returns a dispose function. */
  init(): () => void;
}

/** EXPERIMENT (Step 19): `cart/CartStore` exposes the live Zustand store. */
export interface CartStoreModule {
  cartStore: unknown;
}

/** `./mocks` of a remote: the MSW handlers the shell registers in one worker. */
export interface MocksModule {
  handlers: RequestHandler[];
}

/**
 * The public surface of every remote (design 3.3), keyed by the id passed to `loadRemote`.
 * This is the single description of the remote contract: the shell and each remote
 * import it, so a changed module shape fails typecheck until this file is updated.
 */
export interface RemoteModules {
  'header/Header': ComponentModule;
  /** Throws on render. Only the shell's debug section mounts it (Step 17). */
  'header/DebugCrash': ComponentModule;
  'catalog/Routes': ComponentModule;
  'catalog/DebugCrash': ComponentModule;
  'catalog/mocks': MocksModule;
  'cart/Routes': ComponentModule;
  'cart/CartService': CartServiceModule;
  'cart/CartStore': CartStoreModule;
  'cart/DebugCrash': ComponentModule;
  'cart/mocks': MocksModule;
}

export type RemoteModuleId = keyof RemoteModules;
