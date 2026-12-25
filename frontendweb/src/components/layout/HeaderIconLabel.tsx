import type { ReactNode } from 'react';

interface HeaderIconLabelProps {
  icon: ReactNode;
  label: string;
  badge?: number;
}

/** Icon-over-label content shared by the account, wishlist, and cart header buttons. */
export function HeaderIconLabel({ icon, label, badge }: HeaderIconLabelProps) {
  return (
    <span className="flex flex-col items-center gap-0.5">
      <span className="relative flex">
        {icon}
        {typeof badge === 'number' && badge > 0 && (
          <span data-header-badge="" className="absolute -right-3 -top-2.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brand px-1 text-[10px] font-semibold leading-none text-white">
            {badge > 99 ? '99+' : badge}
          </span>
        )}
      </span>
      {/* Visually hidden, not removed — screen readers still get the label. */}
      <span className="sr-only">{label}</span>
    </span>
  );
}
