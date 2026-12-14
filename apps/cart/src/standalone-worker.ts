import { createCartHandlers } from './mocks/handlers';

/**
 * Starts the cart's own MSW worker for standalone mode, so checkout works on :3003.
 * Inside the shell this is not used: the shell runs one worker for every remote.
 */
export async function startStandaloneWorker(): Promise<void> {
  const { setupWorker } = await import('msw/browser');
  const worker = setupWorker(...createCartHandlers());
  await worker.start({ onUnhandledFrame: 'bypass' });
}
