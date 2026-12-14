/// <reference types="@rsbuild/core/types" />

interface ImportMetaEnv {
  /** `false` turns MSW off. Unset or any other value turns it on (design.md 3.8). */
  readonly PUBLIC_ENABLE_MOCKS?: string;
}
