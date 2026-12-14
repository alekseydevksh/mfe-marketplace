import { type RefObject, useEffect, useRef } from 'react';
import { useLocation } from 'react-router';

/** How long to wait for a lazily loaded remote to render its heading. */
const HEADING_WAIT_MS = 3000;

function focusElement(element: HTMLElement): void {
  if (!element.hasAttribute('tabindex')) element.setAttribute('tabindex', '-1');
  element.focus({ preventScroll: false });
}

/**
 * On a pathname change, moves focus to the main heading (shell spec, Accessibility and focus).
 * Remotes render lazily, so `main` gets focus right away and the heading takes over as soon as it appears,
 * unless the user has moved focus somewhere else in the meantime. Search-param changes do not count.
 */
export function useFocusOnRouteChange(main: RefObject<HTMLElement | null>): void {
  const { pathname } = useLocation();
  const previous = useRef(pathname);

  useEffect(() => {
    if (previous.current === pathname) return;
    previous.current = pathname;
    const root = main.current;
    if (!root) return;

    let target: HTMLElement | null = null;
    const focusHeading = (): void => {
      const heading = root.querySelector<HTMLElement>('h1');
      if (heading && heading !== target) {
        target = heading;
        focusElement(heading);
      }
    };

    focusElement(root);
    focusHeading();

    // A remote may render a placeholder heading first and replace it later. Keep watching for a
    // short time and hand focus to the new heading, but only while focus is still on our own target
    // (or was lost because the old heading was removed). If the user moved focus elsewhere
    // (for example pressed Tab), we deliberately leave it alone.
    const observer = new MutationObserver(() => {
      const active = document.activeElement;
      const ours =
        active === root ||
        active === document.body ||
        (target !== null && (active === target || !target.isConnected));
      if (ours) focusHeading();
    });
    const timer = setTimeout(() => {
      observer.disconnect();
    }, HEADING_WAIT_MS);
    observer.observe(root, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      clearTimeout(timer);
    };
  }, [pathname, main]);
}
