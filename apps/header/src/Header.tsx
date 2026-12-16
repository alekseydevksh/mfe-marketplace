import { Container, VisuallyHidden } from '@mp/ui';
import { type FormEvent, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate, useSearchParams } from 'react-router';

import { CartBadge, cartLabel, useCartQuantity } from './CartBadge';
import styles from './Header.module.css';
import { SessionControl } from './SessionControl';

/** `/catalog?q=<term>` with every other param dropped; an empty term removes `q`. */
export function searchUrl(term: string): string {
  const trimmed = term.trim();
  return trimmed === '' ? '/catalog' : `/catalog?${new URLSearchParams({ q: trimmed })}`;
}

function SearchForm() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const onCatalog = pathname === '/catalog' || pathname.startsWith('/catalog/');
  const urlTerm = onCatalog ? (params.get('q') ?? '') : '';
  // Re-sync the field when the URL term changes from outside (Back button, a link).
  const [synced, setSynced] = useState(urlTerm);
  const [term, setTerm] = useState(urlTerm);
  if (synced !== urlTerm) {
    setSynced(urlTerm);
    setTerm(urlTerm);
  }

  function onSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    void navigate(searchUrl(term));
  }

  return (
    <form role="search" className={styles.search} onSubmit={onSubmit}>
      <label htmlFor="mp-header-search">
        <VisuallyHidden>Search products</VisuallyHidden>
      </label>
      <input
        id="mp-header-search"
        type="search"
        name="q"
        className={styles.searchInput}
        placeholder="Search products"
        value={term}
        onChange={(event) => setTerm(event.target.value)}
      />
    </form>
  );
}

/** The `header/Header` remote: logo, navigation, search, cart badge and session control. Knows nothing about the cart implementation. */
export function Header() {
  const quantity = useCartQuantity();

  return (
    <Container className={styles.root}>
      <Link to="/catalog" className={styles.logo}>
        Marketplace
      </Link>
      <nav aria-label="Main" className={styles.nav}>
        <NavLink to="/catalog" className={styles.link}>
          Catalog
        </NavLink>
        <NavLink to="/cart" className={styles.link} aria-label={cartLabel(quantity)}>
          Cart
          <CartBadge quantity={quantity} />
        </NavLink>
      </nav>
      <SearchForm />
      <SessionControl />
    </Container>
  );
}
