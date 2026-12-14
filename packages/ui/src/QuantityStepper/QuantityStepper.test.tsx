import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { QuantityStepper } from './QuantityStepper';

function Controlled({ initial }: { initial: number }) {
  const [value, setValue] = useState(initial);
  return <QuantityStepper value={value} onChange={setValue} />;
}

const spin = () => screen.getByRole('spinbutton');

describe('QuantityStepper', () => {
  it('exposes the spinbutton semantics with bounds 1 to 10', () => {
    render(<Controlled initial={3} />);
    expect(spin().getAttribute('aria-valuenow')).toBe('3');
    expect(spin().getAttribute('aria-valuemin')).toBe('1');
    expect(spin().getAttribute('aria-valuemax')).toBe('10');
  });

  it('changes the value with Arrow keys, Home and End', () => {
    render(<Controlled initial={3} />);
    fireEvent.keyDown(spin(), { key: 'ArrowUp' });
    expect(spin().textContent).toBe('4');
    fireEvent.keyDown(spin(), { key: 'ArrowDown' });
    fireEvent.keyDown(spin(), { key: 'ArrowDown' });
    expect(spin().textContent).toBe('2');
    fireEvent.keyDown(spin(), { key: 'End' });
    expect(spin().textContent).toBe('10');
    fireEvent.keyDown(spin(), { key: 'Home' });
    expect(spin().textContent).toBe('1');
  });

  it('never goes below 1 or above 10', () => {
    const onChange = vi.fn();
    const { rerender } = render(<QuantityStepper value={1} onChange={onChange} />);
    fireEvent.keyDown(spin(), { key: 'ArrowDown' });
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByLabelText<HTMLButtonElement>('Decrease quantity').disabled).toBe(true);

    rerender(<QuantityStepper value={10} onChange={onChange} />);
    fireEvent.keyDown(spin(), { key: 'ArrowUp' });
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByLabelText<HTMLButtonElement>('Increase quantity').disabled).toBe(true);
  });

  it('works with the buttons', () => {
    render(<Controlled initial={5} />);
    fireEvent.click(screen.getByLabelText('Increase quantity'));
    expect(spin().textContent).toBe('6');
    fireEvent.click(screen.getByLabelText('Decrease quantity'));
    fireEvent.click(screen.getByLabelText('Decrease quantity'));
    expect(spin().textContent).toBe('4');
  });

  it('ignores other keys without preventing them', () => {
    const onChange = vi.fn();
    render(<QuantityStepper value={5} onChange={onChange} />);
    const notPrevented = fireEvent.keyDown(spin(), { key: 'Tab' });
    expect(notPrevented).toBe(true);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('is reachable by keyboard', () => {
    render(<Controlled initial={2} />);
    spin().focus();
    expect(document.activeElement).toBe(spin());
  });

  it('shows an out-of-range value clamped, with valid ARIA values', () => {
    render(<QuantityStepper value={0} onChange={vi.fn()} />);
    expect(spin().textContent).toBe('1');
    expect(spin().getAttribute('aria-valuenow')).toBe('1');
  });
});
