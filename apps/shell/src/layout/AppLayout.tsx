import { Button, Container } from '@mp/ui';
import { type MouseEvent, useRef } from 'react';
import { Link, Outlet } from 'react-router';

import { RemoteBoundary, type RemoteLoader } from '../remotes/RemoteBoundary';
import { ToastHost } from '../toast/ToastHost';
import styles from './AppLayout.module.css';
import { useFocusOnRouteChange } from './use-focus-on-route-change';

export const MAIN_ID = 'main';

/** Moves focus to `main`. A plain `#main` link would not move focus in every browser with a router. */
function skipToContent(event: MouseEvent<HTMLAnchorElement>): void {
  event.preventDefault();
  document.getElementById(MAIN_ID)?.focus();
}

export interface AppLayoutProps {
  /** Remote loader override, used by tests so they do not need a Module Federation runtime. */
  loadRemote?: RemoteLoader;
}

/** Minimal bar shown in the header slot while the `header` remote is down (shell spec, Remote isolation). */
function HeaderFallback({ retry }: { retry: () => void }) {
  return (
    <>
      <Link to="/catalog" className={styles.logo}>
        Marketplace
      </Link>
      <Button variant="ghost" size="small" onClick={retry}>
        Retry header
      </Button>
    </>
  );
}

export function AppLayout({ loadRemote }: AppLayoutProps) {
  const mainRef = useRef<HTMLElement>(null);
  useFocusOnRouteChange(mainRef);

  return (
    <div className={styles.root}>
      <a className={styles.skipLink} href={`#${MAIN_ID}`} onClick={skipToContent}>
        Skip to content
      </a>
      <header className={styles.header}>
        {/* The header remote brings its own Container, so the fallbacks do the same. */}
        <RemoteBoundary
          id="header/Header"
          load={loadRemote}
          loading={
            <Container className={styles.headerInner}>
              <span className={styles.logo}>Marketplace</span>
            </Container>
          }
          fallback={({ retry }) => (
            <Container className={styles.headerInner}>
              <HeaderFallback retry={retry} />
            </Container>
          )}
        />
      </header>
      <main id={MAIN_ID} ref={mainRef} tabIndex={-1} className={styles.main}>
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
