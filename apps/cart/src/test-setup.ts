import { cleanup } from '@testing-library/react';
import { afterAll, afterEach } from 'vitest';

// Vitest globals are off, so Testing Library does not unmount between tests on its own.
afterEach(cleanup);

// Node's `fetch` rejects relative URLs, but the app calls `/api/...` like a browser does.
// Only string URLs are rewritten (not `URL` or `Request` inputs). Resolve them against the jsdom page URL so `msw/node` can match them.
const nativeFetch = globalThis.fetch;
globalThis.fetch = (input, init) =>
  nativeFetch(
    typeof input === 'string' && input.startsWith('/') && !input.startsWith('//')
      ? new URL(input, location.href)
      : input,
    init,
  );
afterAll(() => {
  globalThis.fetch = nativeFetch;
});
