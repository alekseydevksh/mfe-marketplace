import { useId } from 'react';

import { SORT_OPTIONS, type SortValue } from './params';
import styles from './SortSelect.module.css';

export function SortSelect({
  value,
  onChange,
}: {
  value: SortValue;
  onChange: (sort: SortValue) => void;
}) {
  const id = useId();
  return (
    <div className={styles.root}>
      <label htmlFor={id}>Sort by</label>
      <select
        id={id}
        className={styles.select}
        value={value}
        onChange={(event) => {
          const option = SORT_OPTIONS.find((item) => item.value === event.target.value);
          if (option) onChange(option.value);
        }}
      >
        {SORT_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
