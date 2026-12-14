/**
 * Debug-only component: throws on render so the shell's error reporting can be checked end to end.
 * The shell mounts it only from the `/about` debug section (`PUBLIC_ENABLE_DEBUG=true`).
 */
export default function DebugCrash(): never {
  throw new Error('Debug crash from the catalog remote');
}
