import { Button, Container, Skeleton } from '@mp/ui';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';

import { CategoryChips } from './CategoryChips';
import { Pagination } from './Pagination';
import {
  applyPatch,
  type CatalogParams,
  clearedParams,
  hasActiveFilters,
  parseCatalogParams,
} from './params';
import { ProductCard } from './ProductCard';
import styles from './ProductListPage.module.css';
import { categoriesQuery, productsQuery } from './queries';
import { SortSelect } from './SortSelect';

const PAGE_SIZE = 12;

function GridSkeleton() {
  return (
    <div>
      <div className={styles.grid} aria-hidden="true">
        {Array.from({ length: PAGE_SIZE }, (_, index) => (
          <div key={index} className={styles.skeletonCard}>
            <Skeleton height="9rem" />
            <Skeleton width="40%" />
            <Skeleton width="80%" />
            <Skeleton width="30%" />
          </div>
        ))}
      </div>
    </div>
  );
}

function resultsSummary(total: number, params: CatalogParams): string {
  const noun = total === 1 ? 'product' : 'products';
  const parts = [`${String(total)} ${noun}`];
  if (params.q) parts.push(`matching “${params.q}”`);
  if (params.category) parts.push(`in ${params.category}`);
  return parts.join(' ');
}

/** `/catalog`: grid, filters and pagination, all driven by the URL (catalog spec). */
export function ProductListPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const params = parseCatalogParams(searchParams);

  const products = useQuery(productsQuery(params));
  const categories = useQuery(categoriesQuery());

  // Each change adds a history entry, so Back and Forward restore earlier states.
  const update = (patch: Partial<CatalogParams>) =>
    setSearchParams(applyPatch(searchParams, patch));
  const clearFilters = () => setSearchParams(clearedParams(searchParams));

  const { data } = products;
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  let body;
  if (products.isError && !data) {
    body = (
      <div role="alert" className={styles.message}>
        <p>Could not load products.</p>
        <Button variant="secondary" onClick={() => void products.refetch()}>
          Retry
        </Button>
      </div>
    );
  } else if (!data) {
    body = <GridSkeleton />;
  } else if (data.items.length === 0) {
    const pastTheEnd = data.total > 0;
    body = (
      <div className={styles.message}>
        <p>
          {pastTheEnd ? 'There are no products on this page.' : 'No products match your search.'}
        </p>
        {pastTheEnd ? (
          <Button variant="secondary" onClick={() => update({ page: 1 })}>
            Go to the first page
          </Button>
        ) : (
          <Button variant="secondary" onClick={clearFilters}>
            Clear filters
          </Button>
        )}
      </div>
    );
  } else {
    body = (
      <>
        <ul className={styles.grid} aria-busy={products.isPlaceholderData || undefined}>
          {data.items.map((product) => (
            <li key={product.id} className={styles.item}>
              <ProductCard product={product} />
            </li>
          ))}
        </ul>
        <Pagination
          page={params.page}
          totalPages={totalPages}
          busy={products.isPlaceholderData}
          onPageChange={(page) => update({ page })}
        />
      </>
    );
  }

  return (
    <Container className={styles.root}>
      <h1 className={styles.heading}>Catalog</h1>
      <CategoryChips
        categories={categories.data}
        selected={params.category}
        onSelect={(category) => update({ category })}
      />
      <div className={styles.toolbar}>
        <p className={styles.summary} role="status">
          {data ? resultsSummary(data.total, params) : products.isError ? '' : 'Loading products…'}
        </p>
        <div className={styles.toolbarActions}>
          {hasActiveFilters(params) && data?.total !== 0 ? (
            <Button variant="ghost" size="small" onClick={clearFilters}>
              Clear filters
            </Button>
          ) : null}
          <SortSelect value={params.sort} onChange={(sort) => update({ sort })} />
        </div>
      </div>
      <div className={products.isPlaceholderData ? styles.stale : undefined}>{body}</div>
    </Container>
  );
}
