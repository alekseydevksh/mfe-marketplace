import { useEffect, useState } from 'react';

import { type BuildInfoRow, loadBuildInfo } from './build-info';
import styles from './BuildInfoTable.module.css';

export interface BuildInfoTableProps {
  /** Replaces the network lookup, for tests. */
  load?: (signal: AbortSignal) => Promise<BuildInfoRow[]>;
}

function formatBuiltAt(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toISOString().replace('T', ' ').slice(0, 16);
}

/** What was deployed: one row per app, from `remotes.json` and each app's `meta.json`. */
export function BuildInfoTable({ load = loadBuildInfo }: BuildInfoTableProps) {
  const [rows, setRows] = useState<BuildInfoRow[] | undefined>();

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal).then(
      (result) => {
        if (!controller.signal.aborted) setRows(result);
      },
      () => {
        // The real loader never rejects. Show every row as unavailable instead of loading forever.
        if (!controller.signal.aborted) setRows([]);
      },
    );
    return () => controller.abort();
  }, [load]);

  return (
    <section aria-labelledby="build-info-heading">
      <h2 id="build-info-heading">Build info</h2>
      {rows === undefined ? (
        <p role="status">Loading build info…</p>
      ) : (
        <table className={styles.table}>
          <caption className={styles.caption}>Version of each app that is running now</caption>
          <thead>
            <tr>
              <th scope="col">App</th>
              <th scope="col">Version</th>
              <th scope="col">Git SHA</th>
              <th scope="col">Built (UTC)</th>
              <th scope="col">@mp/ui</th>
              <th scope="col">@mp/contracts</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) =>
              row.status === 'ok' ? (
                <tr key={row.id}>
                  <th scope="row">{row.id}</th>
                  <td>{row.meta.version}</td>
                  <td>
                    <code>{row.meta.gitSha}</code>
                  </td>
                  <td>
                    <time dateTime={row.meta.builtAt}>{formatBuiltAt(row.meta.builtAt)}</time>
                  </td>
                  <td>{row.meta.uiVersion}</td>
                  <td>{row.meta.contractsVersion}</td>
                </tr>
              ) : (
                <tr key={row.id}>
                  <th scope="row">{row.id}</th>
                  <td colSpan={5} className={styles.unavailable}>
                    unavailable
                  </td>
                </tr>
              ),
            )}
          </tbody>
        </table>
      )}
    </section>
  );
}
