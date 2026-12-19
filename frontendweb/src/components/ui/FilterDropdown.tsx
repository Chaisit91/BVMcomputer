import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { FiCheck, FiChevronDown } from 'react-icons/fi';
import { cn } from '../../lib/cn';

export interface FilterDropdownOption {
  value: string;
  label: string;
}

interface FilterDropdownProps {
  /** Shown on the pill while nothing is chosen (e.g. "Brand"). */
  label: string;
  value: string;
  options: FilterDropdownOption[];
  onChange: (value: string) => void;
  /** Text put in front of the chosen value on the pill (e.g. "เรียงตาม: "). */
  valuePrefix?: string;
  /** Highlight the pill (red) when a value is chosen — off for a sort box that always has a value. */
  highlightWhenSet?: boolean;
  className?: string;
}

/** A compact single-choice dropdown (Radix DropdownMenu radio group) — used by the PC-builder filters and sort. */
export function FilterDropdown({ label, value, options, onChange, valuePrefix = '', highlightWhenSet = true, className }: FilterDropdownProps) {
  const chosen = options.find((option) => option.value === value && option.value !== '');
  const active = highlightWhenSet && Boolean(chosen);

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          className={cn(
            'flex h-9 items-center justify-between gap-2 rounded-lg border bg-white px-3.5 text-sm font-medium outline-none transition-colors',
            'hover:border-slate-400 focus-visible:ring-2 focus-visible:ring-brand/30 data-[state=open]:border-slate-400',
            active ? 'border-brand text-brand' : 'border-slate-200 text-ink',
            className,
          )}
        >
          <span className="truncate">{chosen ? `${valuePrefix}${chosen.label}` : label}</span>
          <FiChevronDown size={16} aria-hidden="true" className="shrink-0 text-slate-500" />
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="start"
          sideOffset={6}
          className="z-50 max-h-72 min-w-[var(--radix-dropdown-menu-trigger-width)] overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-card"
        >
          <DropdownMenu.RadioGroup value={value} onValueChange={onChange}>
            {options.map((option) => (
              <DropdownMenu.RadioItem
                key={option.value}
                value={option.value}
                className="relative flex cursor-pointer select-none items-center rounded-lg py-2 pl-8 pr-3 text-sm text-ink outline-none data-[highlighted]:bg-slate-100 data-[state=checked]:font-semibold data-[state=checked]:text-brand"
              >
                <DropdownMenu.ItemIndicator className="absolute left-2.5 flex items-center">
                  <FiCheck size={14} aria-hidden="true" />
                </DropdownMenu.ItemIndicator>
                {option.label}
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
