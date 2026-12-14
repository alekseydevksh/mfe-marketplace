import type { RemoteModuleId } from '@mp/contracts/remotes';
import { Button } from '@mp/ui';

export type RemoteErrorKind = 'load' | 'render';

/** Friendly, per-remote copy. It says what still works, because the rest of the shell stays alive. */
const REMOTE_COPY: Record<string, { name: string; rest: string }> = {
  header: { name: 'The header', rest: 'You can still use the rest of the page.' },
  catalog: { name: 'The catalog', rest: 'Your cart and checkout still work.' },
  cart: { name: 'The cart', rest: 'You can keep browsing the catalog.' },
};

export interface RemoteFallbackProps {
  id: RemoteModuleId;
  kind: RemoteErrorKind;
  retry: () => void;
}

export function RemoteFallback({ id, kind, retry }: RemoteFallbackProps) {
  const remote = id.split('/')[0] ?? id;
  const copy = REMOTE_COPY[remote] ?? { name: remote, rest: 'The rest of the app still works.' };
  const problem =
    kind === 'load'
      ? `${copy.name} could not be loaded.`
      : `${copy.name} ran into a problem and stopped.`;

  return (
    <div role="alert">
      <p>
        {problem} {copy.rest}
      </p>
      <Button variant="secondary" onClick={retry}>
        Retry
      </Button>
    </div>
  );
}
