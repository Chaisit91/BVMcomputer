import { useState } from 'react';
import type { IconType } from 'react-icons';
import { FiAlertCircle, FiCheckCircle, FiMinus, FiPlus, FiXCircle } from 'react-icons/fi';
import { Link } from 'react-router-dom';
import { cn } from '../../lib/cn';
import { formatTHB } from '../../lib/format';
import type { OptionCompatibility } from '../../services/build/compatibilityService';

export interface BuildOptionItem {
  id: string;
  name: string;
  price: number;
  /** Product photo; the category icon shows when it's missing or fails to load. */
  imageUrl?: string;
  badge?: string;
  inStock: boolean;
}

interface BuildOptionCardProps {
  item: BuildOptionItem;
  icon: IconType;
  /** The product's real detail page; clicking the card (anywhere but the +/− button) opens it in a new tab. */
  href: string;
  /** Whether this part is the one currently picked for the build (the parent's state — the button just reflects it). */
  selected: boolean;
  /** "+" button: pick this part for the build. */
  onSelect: () => void;
  /** "−" button: take this part out of the build again. */
  onRemove: () => void;
  /** Compatibility verdict for this part with the rest of the build; omitted when the check isn't available. */
  compatibility?: OptionCompatibility;
  /** The verdict is still being worked out: "+" stays disabled until it's known. */
  checking?: boolean;
}

const compatibilityLabel = {
  compatible: { text: 'เข้ากันได้', icon: FiCheckCircle, className: 'text-emerald-600' },
  warning: { text: 'ต้องยืนยันสเปค', icon: FiAlertCircle, className: 'text-amber-600' },
  incompatible: { text: 'ใช้ร่วมกันไม่ได้', icon: FiXCircle, className: 'text-red-600' },
} as const;

/**
 * One part option inside a build step. The card itself is a link to the product page (new tab); the +/− button in its
 * corner is a separate button that only adds/removes the part, so the two never trigger each other.
 *
 * Hover works on two separate levels: anywhere on the card makes it float (deeper shadow and a firmer border, never a transform, so the card and its neighbours stay put) (`group`), but the picture
 * only zooms while the pointer is over the photo area itself (`group/photo`).
 */
export function BuildOptionCard({ item, icon: Icon, href, selected, onSelect, onRemove, compatibility, checking = false }: BuildOptionCardProps) {
  const label = compatibility && compatibility.status in compatibilityLabel
    ? compatibilityLabel[compatibility.status as keyof typeof compatibilityLabel]
    : null;
  const incompatible = compatibility?.status === 'incompatible';
  // "+" is a real disabled button for a part that can't go in (or isn't checked yet); "−" always works.
  const addBlocked = !selected && (incompatible || checking);
  const [imageFailed, setImageFailed] = useState(false);
  const showImage = Boolean(item.imageUrl) && !imageFailed;

  return (
    <div className="group relative h-full">
      <Link
        to={href}
        target="_blank"
        rel="noopener noreferrer"
        title={compatibility?.reason}
        className={cn(
          'relative flex h-full flex-col overflow-hidden rounded-xl border bg-white p-3 text-left shadow-sm outline-none',
          'border-slate-200 transition-shadow duration-300 ease-out group-hover:shadow-[0_12px_28px_-8px_rgba(11,18,32,0.25)] focus-visible:ring-2 focus-visible:ring-brand/40',
                    incompatible && !selected && 'opacity-60',
        )}
      >
        {item.badge && (
          <span className="absolute left-2 top-2 z-10 rounded-md bg-ink px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white shadow-sm">
            {item.badge}
          </span>
        )}

        <div className="group/photo flex h-36 items-center justify-center overflow-hidden sm:h-44 xl:h-48">
          {showImage ? (
            <img
              src={item.imageUrl}
              alt={item.name}
              loading="lazy"
              onError={() => setImageFailed(true)}
              className="h-full w-full object-contain transition-transform duration-300 ease-out group-hover/photo:scale-105"
            />
          ) : (
            <Icon size={56} className="text-slate-300 transition-transform duration-300 ease-out group-hover/photo:scale-105" aria-hidden="true" />
          )}
        </div>

        <div className="mt-3 flex flex-1 flex-col gap-2.5">
          <h3 title={item.name} className="line-clamp-2 min-h-[2.5rem] break-words text-sm font-medium leading-5 text-ink">{item.name}</h3>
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
          <div className="mt-auto flex h-8 items-center justify-between gap-2 box-content pt-1.5">
            <span className="text-base font-semibold text-ink">{formatTHB(item.price)}</span>
            {/* Keeps the corner free for the button, which is positioned over it below. */}
            <span className="h-8 w-8 shrink-0" aria-hidden="true" />
          </div>
        </div>
      </Link>

      <button
        type="button"
        aria-pressed={selected}
        disabled={addBlocked}
        aria-label={selected ? `นำ ${item.name} ออกจากจัดสเปค` : `เพิ่ม ${item.name} ลงในจัดสเปค`}
        onClick={(event) => {
          // The button sits beside the link in the DOM, so this can't open the product page; stop it bubbling anyway.
          event.stopPropagation();
          if (selected) onRemove();
          else if (!addBlocked) onSelect();
        }}
        className={cn(
          'absolute bottom-3 right-3 z-10 flex h-8 w-8 items-center justify-center rounded-lg border outline-none',
          'transition-[background-color,border-color,color] duration-200 ease-out focus-visible:ring-2 focus-visible:ring-brand/40',
          selected
            ? 'border-brand bg-brand text-white'
            : incompatible
              ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-300'
              : 'border-brand bg-white text-brand enabled:hover:bg-brand enabled:hover:text-white disabled:cursor-progress',
        )}
      >
        {selected ? <FiMinus size={16} aria-hidden="true" /> : <FiPlus size={16} aria-hidden="true" />}
      </button>
    </div>
  );
}
