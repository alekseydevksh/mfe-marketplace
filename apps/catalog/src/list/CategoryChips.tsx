import { Skeleton } from '@mp/ui';

import type { CategoryCount } from '../api/client';
import styles from './CategoryChips.module.css';

export interface CategoryChipsProps {
  /** `undefined` while loading. */
  categories: readonly CategoryCount[] | undefined;
  selected: string;
  onSelect: (category: string) => void;
}

/** Category filter with product counts. Pressing the selected chip clears it. */
export function CategoryChips({ categories, selected, onSelect }: CategoryChipsProps) {
  if (!categories) {
    return (
      <div className={styles.row} aria-hidden="true">
        <Skeleton width="5rem" height="2.5rem" />
        <Skeleton width="7rem" height="2.5rem" />
        <Skeleton width="7rem" height="2.5rem" />
      </div>
    );
  }
  const total = categories.reduce((sum, category) => sum + category.count, 0);
  return (
    <div className={styles.row} role="group" aria-label="Categories">
      <button
        type="button"
        className={styles.chip}
        aria-pressed={selected === ''}
        onClick={() => onSelect('')}
      >
        All <span className={styles.count}>({total})</span>
      </button>
      {categories.map((category) => (
        <button
          key={category.name}
          type="button"
          className={styles.chip}
          aria-pressed={selected === category.name}
          onClick={() => onSelect(selected === category.name ? '' : category.name)}
        >
          {category.name} <span className={styles.count}>({category.count})</span>
        </button>
      ))}
    </div>
  );
}
