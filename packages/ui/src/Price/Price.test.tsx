import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { formatPrice, Price } from './Price';

describe('formatPrice', () => {
  it('formats integer cents as currency', () => {
    expect(formatPrice(0)).toBe('$0.00');
    expect(formatPrice(1)).toBe('$0.01');
    expect(formatPrice(750)).toBe('$7.50');
    expect(formatPrice(10000)).toBe('$100.00');
    expect(formatPrice(123456)).toBe('$1,234.56');
  });

  it('uses Intl for other currencies and locales', () => {
    expect(formatPrice(123456, { currency: 'EUR', locale: 'de-DE' })).toBe(
      new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(1234.56),
    );
  });

  it('rejects values that are not integer cents', () => {
    expect(() => formatPrice(19.99)).toThrow(RangeError);
    expect(() => formatPrice(Number.NaN)).toThrow(RangeError);
    expect(() => formatPrice(Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });
});

describe('Price', () => {
  it('renders the formatted amount', () => {
    render(<Price cents={4999} data-testid="price" />);
    expect(screen.getByTestId('price').textContent).toBe('$49.99');
  });
});
