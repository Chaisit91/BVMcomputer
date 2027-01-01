import { FiSearch, FiX } from 'react-icons/fi';
import { buildSortOptions, type BuildSort } from '../../data/catalog/buildFilters';
import { FilterDropdown } from '../ui/FilterDropdown';

export interface BuildFilterField {
  key: string;
  label: string;
  /** Distinct values available in the active category. */
  options: string[];
  value: string;
}

interface BuildSearchFilterProps {
  /** Name of the category being browsed. */
  title: string;
  /** How many products the list currently shows (after search + filters). */
  count: number;
  query: string;
  onQueryChange: (query: string) => void;
  filters: BuildFilterField[];
  onFilterChange: (key: string, value: string) => void;
  sort: BuildSort;
  onSortChange: (sort: BuildSort) => void;
  /** True while a search or filter is narrowing the list; enables "ล้างทั้งหมด". */
  canClear: boolean;
  onClear: () => void;
}

/**
 * Header of the product column of the PC builder: category name + count, a search box and the sort dropdown on the
 * first row, then one dropdown per spec of that category (the parent passes the fields of the active category, so they
 * change with it) and "ล้างทั้งหมด". There's no outer box. The search/sort group is pinned to the right and has fixed
 * widths, so it keeps the same size and place for every category.
 */
export function BuildSearchFilter({
  title, count, query, onQueryChange, filters, onFilterChange, sort, onSortChange, canClear, onClear,
}: BuildSearchFilterProps) {
  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="flex min-w-0 items-baseline gap-2 text-2xl font-bold text-ink sm:text-3xl">
          <span className="truncate">{title}</span>
          <span className="shrink-0 text-base font-normal text-slate-400">({count})</span>
        </h2>

        <div className="flex flex-col gap-3 sm:shrink-0 sm:flex-row sm:items-center">
          <label className="flex h-11 w-full min-w-0 items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3.5 shadow-sm transition-colors focus-within:border-brand sm:w-64">
            <FiSearch size={18} className="shrink-0 text-slate-400" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
              placeholder="ค้นหารุ่น..."
              aria-label="ค้นหาสินค้าในรายการจัดสเปค"
              className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-slate-400"
            />
          </label>

          <FilterDropdown
            className="h-11 w-full rounded-xl px-3.5 shadow-sm sm:w-48"
            label="เรียงตาม"
            valuePrefix="เรียงตาม: "
            value={sort}
            options={buildSortOptions}
            highlightWhenSet={false}
            onChange={(value) => onSortChange(value as BuildSort)}
          />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2.5 border-b border-slate-200 pb-4">
        {filters.map((field) => (
          <FilterDropdown
            key={field.key}
            label={field.label}
            value={field.value}
            options={[{ value: '', label: 'ทั้งหมด' }, ...field.options.map((option) => ({ value: option, label: option }))]}
            onChange={(value) => onFilterChange(field.key, value)}
          />
        ))}

        <button
          type="button"
          onClick={onClear}
          disabled={!canClear}
          className="ml-auto flex h-9 items-center gap-1.5 rounded-lg px-2 text-sm text-slate-500 transition-colors enabled:hover:text-brand disabled:cursor-default disabled:opacity-50"
        >
          <FiX size={16} aria-hidden="true" />
          ล้างทั้งหมด
        </button>
      </div>
    </div>
  );
}
