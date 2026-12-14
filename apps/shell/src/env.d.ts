/// <reference types="@rsbuild/core/types" />

interface ImportMetaEnv {
  /** `false` turns MSW off. Unset or any other value turns it on (design.md 3.8). */
  readonly PUBLIC_ENABLE_MOCKS?: string;
  /** Sentry DSN. Empty or unset turns Sentry off (design.md 3.8). */
  readonly PUBLIC_SENTRY_DSN?: string;
  /** `development` or `demo`. */
  readonly PUBLIC_SENTRY_ENV?: string;
  /** `true` shows the crash buttons on `/about`. */
  readonly PUBLIC_ENABLE_DEBUG?: string;
  /** Injected at build time from package.json. */
  readonly PUBLIC_APP_VERSION?: string;
  readonly PUBLIC_GIT_SHA?: string;
}
