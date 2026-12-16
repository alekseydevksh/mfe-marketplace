import { describe, expect, it } from 'vitest';

import { CartItemSchema, type EventName, eventRegistry, ProductSchema } from './index';

const item = {
  productId: 'p-1',
  title: 'Lamp',
  unitPriceCents: 1999,
  imageUrl: 'data:image/svg+xml,x',
  quantity: 1,
};

interface Case {
  valid: unknown[];
  invalid: unknown[];
}

const cases: Record<EventName, Case> = {
  'cart:add': {
    valid: [item, { ...item, quantity: 10, unitPriceCents: 0 }],
    invalid: [
      { ...item, quantity: 0 },
      { ...item, quantity: 11 },
      { ...item, quantity: 1.5 },
      { ...item, unitPriceCents: -1 },
      { ...item, unitPriceCents: 19.99 },
      { ...item, productId: '' },
      { productId: 'p-1' },
    ],
  },
  'cart:remove': {
    valid: [{ productId: 'p-1' }],
    invalid: [{}, { productId: '' }, { productId: 1 }],
  },
  'cart:snapshot-request': { valid: [{}], invalid: [null, 'x'] },
  'cart:updated': {
    valid: [
      { items: [], totalQuantity: 0, subtotalCents: 0 },
      { items: [item], totalQuantity: 1, subtotalCents: 1999 },
    ],
    invalid: [
      { items: [{ ...item, quantity: 0 }], totalQuantity: 1, subtotalCents: 1999 },
      { items: [], totalQuantity: -1, subtotalCents: 0 },
      { items: [], totalQuantity: 0 },
    ],
  },
  'ui:toast': {
    valid: [
      { kind: 'info', message: 'hi' },
      { kind: 'error', message: 'x'.repeat(140) },
    ],
    invalid: [
      { kind: 'warning', message: 'hi' },
      { kind: 'info', message: '' },
      { kind: 'info', message: 'x'.repeat(141) },
    ],
  },
  'session:changed': {
    valid: [{ user: null }, { user: { id: 'u1', name: 'Ada' } }],
    invalid: [{}, { user: { id: 'u1' } }, { user: undefined }],
  },
  'session:login-request': { valid: [{}], invalid: [undefined] },
  'session:logout-request': { valid: [{}], invalid: [undefined, null] },
  'session:snapshot-request': { valid: [{}], invalid: [undefined, 'x'] },
};

describe.each(Object.keys(cases) as EventName[])('event %s', (name) => {
  const schema = eventRegistry[name].versions[1];

  it.each(cases[name].valid)('accepts valid payload %j', (payload) => {
    expect(schema.safeParse(payload).success).toBe(true);
  });

  it.each(cases[name].invalid)('rejects invalid payload %j', (payload) => {
    expect(schema.safeParse(payload).success).toBe(false);
  });

  it('writes the version it also accepts', () => {
    const { current, versions } = eventRegistry[name];
    expect(Object.keys(versions).map(Number)).toContain(current);
  });
});

describe('shared schemas', () => {
  it('CartItem accepts quantity 1 to 10 only', () => {
    expect(CartItemSchema.safeParse({ ...item, quantity: 10 }).success).toBe(true);
    expect(CartItemSchema.safeParse({ ...item, quantity: 11 }).success).toBe(false);
  });

  it('Product keeps money in integer cents and rating between 1 and 5', () => {
    const product = {
      id: 'desk-lamp',
      title: 'Desk lamp',
      description: 'A lamp',
      priceCents: 2500,
      category: 'Home',
      rating: 4.5,
      stock: 0,
      imageUrl: 'data:image/svg+xml,x',
    };
    expect(ProductSchema.safeParse(product).success).toBe(true);
    expect(ProductSchema.safeParse({ ...product, priceCents: 25.5 }).success).toBe(false);
    expect(ProductSchema.safeParse({ ...product, rating: 5.5 }).success).toBe(false);
    expect(ProductSchema.safeParse({ ...product, stock: -1 }).success).toBe(false);
  });
});
