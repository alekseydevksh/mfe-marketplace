import { z } from 'zod';

import { CartItemSchema, cents, SessionUserSchema } from './entities';

/** Maximum length of a toast message (design 3.7). */
export const MAX_TOAST_LENGTH = 140;

// `cart:add` carries exactly one cart line, so it reuses the shared schema.
const cartAddV1 = CartItemSchema;

const cartRemoveV1 = z.object({ productId: z.string().min(1) });

const cartSnapshotRequestV1 = z.object({});

const cartUpdatedV1 = z.object({
  items: z.array(CartItemSchema),
  totalQuantity: z.number().int().nonnegative(),
  subtotalCents: cents,
});

const uiToastV1 = z.object({
  kind: z.enum(['info', 'success', 'error']),
  message: z.string().min(1).max(MAX_TOAST_LENGTH),
});

const sessionChangedV1 = z.object({ user: SessionUserSchema.nullable() });

const sessionLoginRequestV1 = z.object({});

const sessionLogoutRequestV1 = z.object({});

const sessionSnapshotRequestV1 = z.object({});

/**
 * Every event of design 3.7.
 *
 * `current` is the version `emit` writes. `versions` holds every version a receiver
 * accepts. A breaking payload change adds a new entry, bumps `current`, and keeps the
 * old entry for one release (specs/contracts, "Versioning"). It also needs a changeset.
 */
export const eventRegistry = {
  'cart:add': { current: 1, versions: { 1: cartAddV1 } },
  'cart:remove': { current: 1, versions: { 1: cartRemoveV1 } },
  'cart:snapshot-request': { current: 1, versions: { 1: cartSnapshotRequestV1 } },
  'cart:updated': { current: 1, versions: { 1: cartUpdatedV1 } },
  'ui:toast': { current: 1, versions: { 1: uiToastV1 } },
  // Optional events (design 3.7).
  'session:changed': { current: 1, versions: { 1: sessionChangedV1 } },
  'session:login-request': { current: 1, versions: { 1: sessionLoginRequestV1 } },
  'session:logout-request': { current: 1, versions: { 1: sessionLogoutRequestV1 } },
  'session:snapshot-request': { current: 1, versions: { 1: sessionSnapshotRequestV1 } },
} as const;

type Registry = typeof eventRegistry;

export type EventName = keyof Registry;

/** What `on` handlers receive: the payload of any accepted version (without `v`). */
export type EventPayload<N extends EventName> = z.infer<
  Registry[N]['versions'][keyof Registry[N]['versions']]
>;

/** What `emit` accepts: the payload of the current version only. */
export type EmitPayload<N extends EventName> = z.input<
  Registry[N]['versions'][Registry[N]['current']]
>;

/** Prefix of the `CustomEvent` type on `window`. */
export const EVENT_PREFIX = 'mp:';
