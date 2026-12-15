import type { BrowserContext } from '@playwright/test';

type Registry = Record<string, { manifest: string }>;

/**
 * Makes the shell see a different `remotes.json`: the real file with some manifests replaced.
 * The shell reads the file at runtime, so this is exactly what an operator editing it would do
 * (shell spec: Runtime remote registry).
 */
export async function overrideRemotes(
  context: BrowserContext,
  manifests: Partial<Record<'header' | 'catalog' | 'cart', string>>,
): Promise<void> {
  await context.route('**/remotes.json', async (route) => {
    const response = await route.fetch();
    const registry = (await response.json()) as Registry;
    for (const [name, manifest] of Object.entries(manifests)) registry[name] = { manifest };
    await route.fulfill({ response, json: registry });
  });
}

/** `http://localhost:<port>/mf-manifest.json` */
export function manifestUrl(port: number): string {
  return `http://localhost:${String(port)}/mf-manifest.json`;
}

/** Turns a switch server (see `scripts/serve.mjs --switch`) down or up. */
export async function setServerDown(port: number, down: boolean): Promise<void> {
  const response = await fetch(`http://localhost:${String(port)}/__e2e/${down ? 'down' : 'up'}`);
  if (!response.ok)
    throw new Error(`switch server on ${String(port)} answered ${String(response.status)}`);
}
