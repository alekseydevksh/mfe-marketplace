import { createCatalogHandlers } from './mocks/handlers';

/**
 * Starts the catalog's own MSW worker for standalone mode. Inside the shell this is not used:
 * the shell runs one worker for every remote (mock-api spec, Ownership and placement).
 */
export async function startStandaloneWorker(): Promise<void> {
  const { setupWorker } = await import('msw/browser');
  const worker = setupWorker(...createCatalogHandlers());
  await worker.start({ onUnhandledFrame: 'bypass' });
}
