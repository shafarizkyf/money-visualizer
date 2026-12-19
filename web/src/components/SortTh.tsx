import type { SortDir } from '../lib.js';

type SortThProps = {
  label: string;
  active: boolean;
  dir: SortDir;
  num?: boolean;
  onSort: () => void;
};

export default function SortTh({ label, active, dir, num, onSort }: SortThProps) {
  return (
    <th className={num ? 'num' : ''} onClick={onSort} aria-sort={active ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      {label}
      {active && (dir === 'asc' ? ' ▲' : ' ▼')}
    </th>
  );
}
