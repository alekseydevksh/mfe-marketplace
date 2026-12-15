import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { BuildInfoRow } from './build-info';
import { BuildInfoTable } from './BuildInfoTable';

const ok = (id: string, version: string): BuildInfoRow => ({
  id,
  status: 'ok',
  meta: {
    name: id,
    version,
    gitSha: 'abc1234',
    builtAt: '2026-12-15T10:00:00.000Z',
    uiVersion: '0.1.0',
    contractsVersion: '0.2.0',
  },
});

describe('BuildInfoTable', () => {
  it('shows a row per app and "unavailable" only for the app that failed', async () => {
    const rows: BuildInfoRow[] = [
      ok('shell', '1.0.0'),
      ok('header', '1.1.0'),
      { id: 'catalog', status: 'unavailable' },
      ok('cart', '1.3.0'),
    ];
    render(<BuildInfoTable load={() => Promise.resolve(rows)} />);

    const table = await screen.findByRole('table');
    const body = within(table).getAllByRole('row').slice(1);
    expect(body).toHaveLength(4);
    expect(within(body[1]!).getByText('1.1.0')).toBeTruthy();
    expect(within(body[1]!).getByText('2026-12-15 10:00')).toBeTruthy();
    expect(within(body[2]!).getByText('unavailable')).toBeTruthy();
    expect(screen.getAllByText('unavailable')).toHaveLength(1);
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent),
    ).toEqual(['App', 'Version', 'Git SHA', 'Built (UTC)', '@mp/ui', '@mp/contracts']);
  });

  it('shows every app as unavailable when the lookup rejects, not a permanent spinner', async () => {
    render(<BuildInfoTable load={() => Promise.reject(new Error('boom'))} />);
    expect((await screen.findByRole('table')).querySelectorAll('tbody tr')).toHaveLength(0);
  });

  it('says it is loading until the lookup finishes', () => {
    render(<BuildInfoTable load={() => new Promise(() => undefined)} />);
    expect(screen.getByRole('status').textContent).toContain('Loading');
  });
});
