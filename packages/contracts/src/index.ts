export {
  type CartItem,
  CartItemSchema,
  MAX_QUANTITY,
  type Product,
  ProductSchema,
  type SessionUser,
  SessionUserSchema,
} from './entities';
export { emit, on } from './events';
export {
  EVENT_PREFIX,
  type EventName,
  type EventPayload,
  eventRegistry,
  MAX_TOAST_LENGTH,
} from './registry';
export {
  configureContracts,
  ContractError,
  type ContractsConfig,
  type ContractViolation,
  type ViolationReason,
} from './violations';
