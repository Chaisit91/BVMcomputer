import { useEffect, useMemo, useRef, useState } from 'react';
import type { IconType } from 'react-icons';
import { FiSearch, FiX } from 'react-icons/fi';
import { filterUpgradeProducts } from '../../services/upgrade/productSearchService';
import { useUpgradeProducts } from '../../hooks/useUpgradeProducts';
import { checkBuildCompatibility, type BuildCompatibility } from '../../services/build/compatibilityService';
import { cn } from '../../lib/cn';
import type { UpgradeComponentKey, UpgradeProduct } from '../../types/upgrade';

interface SpecSearchFieldProps {
  component: UpgradeComponentKey;
  label: string;
  placeholder: string;
  icon: IconType;
  value: UpgradeProduct | null;
  onSelect: (product: UpgradeProduct) => void;
  onClear: () => void;
  /** Shows a red asterisk; optional fields get a "(ไม่บังคับ)" hint instead. */
  required?: boolean;
  /** Validation message shown under the field. */
  error?: string;
  /** id for the search input, so form validation can scroll to and focus it. */
  inputId?: string;
  /** Product IDs already filled in the other fields: suggestions that can't go with them are hidden. */
  otherPicks?: Partial<Record<UpgradeComponentKey, string>>;
}

/**
 * Search + autocomplete field for one spec category — not a plain dropdown.
 * Typing filters the real product catalog for that category; picking a result
 * swaps the field into a "selected product" card (thumbnail, brand, SKU, key specs).
 * Products the compatibility rules say can't go with the parts already filled in (the PC
 * builder's check, POST /build/compatibility) aren't suggested: e.g. only AM5 boards for an AM5
 * CPU. If the check isn't available, every product is suggested.
 */
export function SpecSearchField({
  component,
  label,
  placeholder,
  icon: Icon,
  value,
  onSelect,
  onClear,
  required,
  error,
  inputId,
  otherPicks,
}: SpecSearchFieldProps) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // The category list is loaded (into the Redux catalog) the first time the field is opened;
  // suggestions are then just a local filter of it — derived data, so useMemo, not an effect.
  // A failed load simply shows no suggestions.
  const { products: pool } = useUpgradeProducts(component, { enabled: open });

  // Checked once per set of other picks, when the field is opened.
  const picksKey = JSON.stringify(otherPicks ?? {});
  const hasPicks = picksKey !== '{}';
  const [check, setCheck] = useState<{ key: string; result: BuildCompatibility | null } | null>(null);
  useEffect(() => {
    if (!open || !hasPicks || check?.key === picksKey) return;
    let cancelled = false;
    checkBuildCompatibility(JSON.parse(picksKey), component).then((result) => {
      if (!cancelled) setCheck({ key: picksKey, result });
    });
    return () => {
      cancelled = true;
    };
  }, [open, hasPicks, picksKey, component, check?.key]);
  const verdicts = hasPicks && check?.key === picksKey ? check.result?.options : undefined;
  const checking = open && hasPicks && check?.key !== picksKey;

  const fitting = useMemo(
    () => (verdicts ? pool.filter((p) => verdicts[p.productId]?.status !== 'incompatible') : pool),
    [pool, verdicts],
  );
  const hiddenCount = pool.length - fitting.length;
  const results = useMemo(() => filterUpgradeProducts(fitting, query), [fitting, query]);

  useEffect(() => {
    if (!open) return;
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, [open]);

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-xs font-medium text-slate-500">
        {label}{' '}
        {required ? <span className="text-brand">*</span> : <span className="text-slate-400">(ไม่บังคับ)</span>}
      </label>

      {value ? (
        <div className="flex items-center gap-3 rounded-lg border border-brand/30 bg-red-50 px-3 py-2">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-white p-1.5">
            {value.image ? (
              <img src={value.image} alt={value.name} className="h-full w-full rounded-lg object-contain" />
            ) : (
              <Icon size={24} className="text-slate-300" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-ink">{value.name}</p>
            <p className="truncate text-xs text-slate-400">
              {value.brand} · SKU: {value.sku}
            </p>
          </div>
          <button
            type="button"
            aria-label={`เปลี่ยน${label}`}
            onClick={onClear}
            className="shrink-0 text-slate-400 transition-colors hover:text-brand"
          >
            <FiX size={16} aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div ref={containerRef} className="relative">
          <div
            className={cn(
              'flex h-11 items-center rounded-lg border px-3',
              error ? 'border-red-300 bg-red-50/40 focus-within:border-red-400' : 'border-slate-200 focus-within:border-brand',
            )}
          >
            <FiSearch size={15} className="shrink-0 text-slate-400" aria-hidden="true" />
            <input
              id={inputId}
              type="text"
              aria-required={required || undefined}
              aria-invalid={error ? true : undefined}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setOpen(true);
              }}
              onFocus={() => setOpen(true)}
              placeholder={placeholder}
              className="h-full w-full min-w-0 bg-transparent px-2 text-sm text-ink outline-none placeholder:text-slate-400"
            />
          </div>

          {open && !checking && results.length > 0 && (
            <div
              role="listbox"
              className="absolute left-0 right-0 top-full z-20 mt-1 max-h-64 overflow-y-auto no-scrollbar rounded-lg border border-slate-200 bg-white p-1.5 shadow-card"
            >
              {hiddenCount > 0 && (
                <p className="px-2.5 pb-1.5 pt-1 text-[11px] text-slate-400">
                  แสดงเฉพาะรุ่นที่ใช้ร่วมกับสเปคที่กรอกไว้ได้ (ซ่อน {hiddenCount} รุ่น)
                </p>
              )}
              {results.map((item) => (
                <button
                  key={item.productId}
                  type="button"
                  role="option"
                  aria-selected={false}
                  onClick={() => {
                    onSelect(item);
                    setQuery('');
                    setOpen(false);
                  }}
                  className="flex w-full flex-col items-start gap-0.5 rounded-md px-2.5 py-2 text-left transition-colors hover:bg-slate-50"
                >
                  <p className="truncate text-sm text-ink">{item.name}</p>
                  <p className="truncate text-[11px] text-slate-400">{item.specifications.join(' · ')}</p>
                </button>
              ))}
            </div>
          )}

          {open && checking && (
            <div className="absolute left-0 right-0 top-full z-20 mt-1 rounded-lg border border-slate-200 bg-white p-3 text-center text-xs text-slate-400 shadow-card">
              กำลังตรวจรุ่นที่ใช้ร่วมกับสเปคที่กรอกไว้...
            </div>
          )}

          {open && !checking && results.length === 0 && (query.trim() || hiddenCount > 0) && (
            <div className="absolute left-0 right-0 top-full z-20 mt-1 rounded-lg border border-slate-200 bg-white p-3 text-center text-xs text-slate-400 shadow-card">
              {query.trim()
                ? `ไม่พบสินค้าที่ตรงกับ "${query}"${hiddenCount > 0 ? ' ที่ใช้ร่วมกับสเปคที่กรอกไว้ได้' : ''}`
                : 'ไม่มีรุ่นในร้านที่ใช้ร่วมกับสเปคที่กรอกไว้ได้'}
            </div>
          )}
        </div>
      )}

      {error && !value && (
        <p role="alert" className="text-xs text-red-500">
          {error}
        </p>
      )}
    </div>
  );
}
