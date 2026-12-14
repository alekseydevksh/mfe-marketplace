import type { ReactNode } from 'react';

interface PlaceholderPageProps {
  title: string;
  children?: ReactNode;
}

/** Temporary page body. The catalog and cart remotes replace it in later steps. */
export function PlaceholderPage({ title, children }: PlaceholderPageProps) {
  return (
    <section>
      <h1>{title}</h1>
      {children}
    </section>
  );
}
