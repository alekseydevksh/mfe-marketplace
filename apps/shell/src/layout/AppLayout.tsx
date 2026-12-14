import { Container } from '@mp/ui';
import type { MouseEvent } from 'react';
import { Link, Outlet } from 'react-router';

import { ToastHost } from '../toast/ToastHost';
import styles from './AppLayout.module.css';

export const MAIN_ID = 'main';

/** Moves focus to `main`. A plain `#main` link would not move focus in every browser with a router. */
function skipToContent(event: MouseEvent<HTMLAnchorElement>): void {
  event.preventDefault();
  document.getElementById(MAIN_ID)?.focus();
}

export function AppLayout() {
  return (
    <div className={styles.root}>
      <a className={styles.skipLink} href={`#${MAIN_ID}`} onClick={skipToContent}>
        Skip to content
      </a>
      <header className={styles.header}>
        <Container className={styles.headerInner}>
          {/* Header slot: the `header` remote is mounted here in Step 7. */}
          <Link to="/catalog" className={styles.logo}>
            Marketplace
          </Link>
        </Container>
      </header>
      <main id={MAIN_ID} tabIndex={-1} className={styles.main}>
        <Container>
          <Outlet />
        </Container>
      </main>
      <footer className={styles.footer}>
        <Container>
          <p className={styles.footerText}>
            Marketplace demo, built as micro-frontends. <Link to="/about">About</Link>
          </p>
        </Container>
      </footer>
      <ToastHost />
    </div>
  );
}
