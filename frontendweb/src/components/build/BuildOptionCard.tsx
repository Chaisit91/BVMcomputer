import { useState } from 'react';
import type { IconType } from 'react-icons';
import { FiAlertCircle, FiCheckCircle, FiMinus, FiPlus, FiXCircle } from 'react-icons/fi';
import { cn } from '../../lib/cn';
import { formatTHB } from '../../lib/format';
import type { OptionCompatibility } from '../../services/build/compatibilityService';

export interface BuildOptionItem {
  id: string;
  name: string;
  price: number;
  specLines: string[];
  /** Product photo; the category icon shows when it's missing or fails to load. */
  imageUrl?: string;
  badge?: string;
  inStock: boolean;
}

interface BuildOptionCardProps {
  item: BuildOptionItem;
  icon: IconType;
  selected: boolean;
  onSelect: () => void;
  /** Called instead of onSelect when clicking an already-selected card, to unpick it. */
  onRemove?: () => void;
  /** Compatibility verdict for this part with the rest of the build; omitted when the check isn't available. */
  compatibility?: OptionCompatibility;
}

const compatibilityLabel = {
  compatible: { text: 'เข้ากันได้', icon: FiCheckCircle, className: 'text-emerald-600' },
  warning: { text: 'ต้องยืนยันสเปค', icon: FiAlertCircle, className: 'text-amber-600' },
  incompatible: { text: 'ใช้ร่วมกันไม่ได้', icon: FiXCircle, className: 'text-red-600' },
} as const;

/** One selectable part option inside a build step — click to pick it, click again to remove it. */
export function BuildOptionCard({ item, icon: Icon, selected, onSelect, onRemove, compatibility }: BuildOptionCardProps) {
  const label = compatibility && compatibility.status in compatibilityLabel
    ? compatibilityLabel[compatibility.status as keyof typeof compatibilityLabel]
    : null;
  const incompatible = compatibility?.status === 'incompatible';
  const [imageFailed, setImageFailed] = useState(false);
  const showImage = Boolean(item.imageUrl) && !imageFailed;

  return (
    <button
      type="button"
      onClick={selected && onRemove ? onRemove : onSelect}
      aria-pressed={selected}
      title={compatibility?.reason}
      className={cn(
        'relative flex flex-col overflow-hidden rounded-xl border bg-white p-3 text-left transition-shadow',
        selected ? 'border-brand ring-2 ring-brand/30' : 'border-slate-200 hover:shadow-card',
        incompatible && !selected && 'opacity-60',
      )}
    >
      {item.badge && (
        <span className="absolute left-2 top-2 z-10 rounded-md bg-ink px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white shadow-sm">
          {item.badge}
        </span>
      )}

      <div className="flex aspect-square items-center justify-center overflow-hidden rounded-lg bg-slate-50">
        {showImage ? (
          <img
            src={item.imageUrl}
            alt={item.name}
            loading="lazy"
            onError={() => setImageFailed(true)}
            className="h-full w-full object-contain p-2"
          />
        ) : (
          <Icon size={44} className="text-slate-300" aria-hidden="true" />
        )}
      </div>

      <div className="mt-2 flex flex-1 flex-col gap-1">
        <h3 className="line-clamp-2 min-h-[2.25rem] text-sm font-medium text-ink">{item.name}</h3>
        <p className="line-clamp-2 text-xs text-slate-400">{item.specLines.join(' · ')}</p>
        {label && (
          <p className={cn('flex items-center gap-1 text-[11px] font-medium', label.className)}>
            <label.icon size={12} aria-hidden="true" className="shrink-0" />
            {label.text}
          </p>
        )}
        {compatibility?.reason && compatibility.status !== 'compatible' && (
          <p className="line-clamp-2 text-[11px] text-slate-500">{compatibility.reason}</p>
        )}
        {!item.inStock && <p className="text-[11px] font-medium text-slate-500">สั่งจอง</p>}
        <div className="mt-auto flex items-center justify-between gap-2 pt-1">
          <span className="text-base font-bold text-brand">{formatTHB(item.price)}</span>
          <span
            aria-hidden="true"
            className={cn(
              'flex h-7 w-7 shrink-0 items-center justify-center rounded-md border transition-colors',
              selected ? 'border-brand bg-brand text-white' : 'border-brand bg-white text-brand',
            )}
          >
            {selected ? <FiMinus size={20} /> : <FiPlus size={20} />}
          </span>
        </div>
      </div>
    </button>
  );
}
