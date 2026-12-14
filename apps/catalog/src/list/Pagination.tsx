import { Button } from '@mp/ui';

import styles from './Pagination.module.css';

export interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  /** The next page is loading: block clicks so one click is one history entry. */
  busy?: boolean;
}

export function Pagination({ page, totalPages, onPageChange, busy = false }: PaginationProps) {
  if (totalPages <= 1) return null;
  return (
    <nav className={styles.root} aria-label="Pagination">
      <Button
        variant="secondary"
        disabled={busy || page <= 1}
        onClick={() => onPageChange(page - 1)}
      >
        Previous
      </Button>
      <span aria-current="page">
        Page {page} of {totalPages}
      </span>
      <Button
        variant="secondary"
        disabled={busy || page >= totalPages}
        onClick={() => onPageChange(page + 1)}
      >
        Next
      </Button>
    </nav>
  );
}
