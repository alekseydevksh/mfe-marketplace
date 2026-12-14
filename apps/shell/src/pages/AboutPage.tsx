import { Button } from '@mp/ui';
import { useState } from 'react';

import {
  type ComponentRemoteId,
  RemoteBoundary,
  type RemoteLoader,
} from '../remotes/RemoteBoundary';

const DEBUG_MODULES: ComponentRemoteId[] = [
  'header/DebugCrash',
  'catalog/DebugCrash',
  'cart/DebugCrash',
];

export interface AboutPageProps {
  /** Shows the crash buttons. Defaults to `PUBLIC_ENABLE_DEBUG === 'true'`. */
  debug?: boolean;
  loadRemote?: RemoteLoader;
}

/** Build info table arrives in Step 18. Until then `/about` holds the debug section only. */
export function AboutPage({
  debug = import.meta.env.PUBLIC_ENABLE_DEBUG === 'true',
  loadRemote,
}: AboutPageProps) {
  return (
    <section>
      <h1>About</h1>
      {debug ? <DebugSection loadRemote={loadRemote} /> : null}
    </section>
  );
}

/** One button per remote. A click mounts that remote's `DebugCrash`, which throws inside its own boundary. */
function DebugSection({ loadRemote }: { loadRemote: RemoteLoader | undefined }) {
  const [crashed, setCrashed] = useState<ComponentRemoteId[]>([]);
  return (
    <section aria-labelledby="debug-heading">
      <h2 id="debug-heading">Debug</h2>
      <p>Trigger a render error in a remote to check error reporting.</p>
      <ul>
        {DEBUG_MODULES.map((id) => {
          const remote = id.split('/')[0];
          return (
            <li key={id}>
              <Button
                variant="secondary"
                onClick={() => setCrashed((prev) => (prev.includes(id) ? prev : [...prev, id]))}
              >
                Crash {remote}
              </Button>
              {crashed.includes(id) ? <RemoteBoundary id={id} load={loadRemote} /> : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
