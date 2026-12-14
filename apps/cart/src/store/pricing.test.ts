import type { CartItem } from '@mp/contracts';
import { describe, expect, it } from 'vitest';

import { computeTotals } from './pricing';

const line = (unitPriceCents: number, quantity = 1, productId = 'p'): CartItem => ({
  productId,
  title: 'Item',
  unitPriceCents,
  imageUrl: '/x.png',
  quantity,
});

describe('Pricing', () => {
  it('Free shipping threshold: a subtotal of exactly 10000 ships free', () => {
    const totals = computeTotals([line(10000)]);
    expect(totals.shippingCents).toBe(0);
    expect(totals.totalCents).toBe(10000);
    expect(totals.freeShippingRemainingCents).toBe(0);
  });

  it('Just below the threshold: 9999 costs 750 shipping and is 1 cent short of free', () => {
    const totals = computeTotals([line(9999)]);
    expect(totals.shippingCents).toBe(750);
    expect(totals.totalCents).toBe(9999 + 750);
    expect(totals.freeShippingRemainingCents).toBe(1);
  });

  it('sums line totals and quantities in integer cents', () => {
    const totals = computeTotals([line(1999, 2, 'a'), line(501, 3, 'b')]);
    expect(totals.subtotalCents).toBe(1999 * 2 + 501 * 3);
    expect(totals.totalQuantity).toBe(5);
  });

  it('an empty cart has no shipping hint', () => {
    expect(computeTotals([]).freeShippingRemainingCents).toBe(0);
  });
});
