import type { ReactNode } from 'react';

/**
 * Custom line + solid icons for the homepage category cards. One shared frame (24×24 grid, 1.6px
 * stroke, currentColor), so all ten have the same weight and change colour together on hover.
 */
export type CategoryIcon = (props: { className?: string }) => ReactNode;

function Svg({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

const solid = { fill: 'currentColor', stroke: 'none' } as const;

export const CpuIcon: CategoryIcon = ({ className }) => (
  <Svg className={className}>
    <rect x="5" y="5" width="14" height="14" rx="2" />
    <rect x="8.75" y="8.75" width="6.5" height="6.5" rx="1" {...solid} />
    <path d="M9 2v3M12 2v3M15 2v3M9 19v3M12 19v3M15 19v3M2 9h3M2 12h3M2 15h3M19 9h3M19 12h3M19 15h3" />
  </Svg>
);

export const MotherboardIcon: CategoryIcon = ({ className }) => (
  <Svg className={className}>
    <rect x="3" y="3" width="18" height="18" rx="2" />
    {/* CPU socket */}
    <rect x="6" y="6" width="6.5" height="6.5" rx="1" />
    <rect x="8.25" y="8.25" width="2" height="2" rx="0.4" {...solid} />
    {/* RAM slots */}
    <rect x="14.6" y="6" width="1.7" height="7" rx="0.5" {...solid} />
    <rect x="17.3" y="6" width="1.7" height="7" rx="0.5" {...solid} />
    {/* PCIe slot */}
    <rect x="6" y="15.6" width="12.5" height="1.9" rx="0.6" {...solid} />
  </Svg>
);

export const GpuIcon: CategoryIcon = ({ className }) => (
  <Svg className={className}>
    {/* Solid card body with the two fan openings cut out, so the card background shows through. */}
    <path
      {...solid}
      fillRule="evenodd"
      d="M6 6h13a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2ZM8.6 8.1a3.4 3.4 0 1 0 0 6.8a3.4 3.4 0 1 0 0-6.8ZM16.4 8.1a3.4 3.4 0 1 0 0 6.8a3.4 3.4 0 1 0 0-6.8Z"
    />
    <circle cx="8.6" cy="11.5" r="1.1" {...solid} />
    <circle cx="16.4" cy="11.5" r="1.1" {...solid} />
    {/* bracket + gold fingers */}
    <path d="M2.2 5.2V19M9.5 17v2.4M12 17v2.4M14.5 17v2.4" />
  </Svg>
);

export const RamIcon: CategoryIcon = ({ className }) => (
  <Svg className={className}>
    <rect x="2" y="7" width="20" height="9" rx="1.5" />
    <rect x="4.5" y="9.4" width="3" height="4.2" rx="0.5" {...solid} />
    <rect x="8.5" y="9.4" width="3" height="4.2" rx="0.5" {...solid} />
    <rect x="12.5" y="9.4" width="3" height="4.2" rx="0.5" {...solid} />
    <rect x="16.5" y="9.4" width="3" height="4.2" rx="0.5" {...solid} />
    {/* contact pins, with the key notch gap */}
    <path d="M5 16v2.4M7.5 16v2.4M10 16v2.4M14 16v2.4M16.5 16v2.4M19 16v2.4" />
  </Svg>
);

export const StorageIcon: CategoryIcon = ({ className }) => (
  <Svg className={className}>
    <rect x="4" y="2.5" width="16" height="19" rx="2" />
    <rect x="7.25" y="7.5" width="9.5" height="6" rx="1" {...solid} />
    <path d="M8.5 17.2h7" />
    <circle cx="6.9" cy="5.4" r="0.85" {...solid} />
    <circle cx="17.1" cy="5.4" r="0.85" {...solid} />
    <circle cx="6.9" cy="18.6" r="0.85" {...solid} />
    <circle cx="17.1" cy="18.6" r="0.85" {...solid} />
  </Svg>
);

export const PsuIcon: CategoryIcon = ({ className }) => (
  <Svg className={className}>
    <rect x="2.5" y="5" width="19" height="14" rx="2" />
    {/* fan grille */}
    <circle cx="9.3" cy="12" r="4.5" />
    <circle cx="9.3" cy="12" r="2.2" />
    <circle cx="9.3" cy="12" r="0.8" {...solid} />
    {/* switch + socket */}
    <rect x="15.6" y="7.8" width="3.2" height="3.6" rx="0.6" {...solid} />
    <path d="M15.6 15.4h3.2" />
  </Svg>
);

export const CaseIcon: CategoryIcon = ({ className }) => (
  <Svg className={className}>
    <rect x="6" y="2.5" width="12" height="19" rx="1.8" />
    {/* side glass panel with a glint */}
    <rect x="8.2" y="5" width="3.8" height="14" rx="0.6" />
    <path d="M9.6 10.2l1-2" />
    {/* front fans */}
    <circle cx="15.1" cy="7" r="1.3" {...solid} />
    <circle cx="15.1" cy="11.5" r="1.3" {...solid} />
    <circle cx="15.1" cy="16" r="1.3" {...solid} />
  </Svg>
);

export const AirCoolerIcon: CategoryIcon = ({ className }) => (
  <Svg className={className}>
    {/* heatsink fins */}
    <path d="M2.5 4.5h5M2.5 7h5M2.5 9.5h5M2.5 12h5M2.5 14.5h5" />
    {/* fan */}
    <rect x="8" y="3" width="13" height="13" rx="2" />
    <circle cx="14.5" cy="9.5" r="4" />
    <circle cx="14.5" cy="9.5" r="1.3" {...solid} />
    {/* heat pipes + base */}
    <path d="M11.5 16v3.5M17.5 16v3.5" />
    <rect x="9.5" y="19.3" width="10" height="2.3" rx="0.6" {...solid} />
  </Svg>
);

export const LiquidCoolerIcon: CategoryIcon = ({ className }) => (
  <Svg className={className}>
    {/* radiator with two fans */}
    <rect x="2.5" y="3" width="19" height="7" rx="1.5" />
    <circle cx="8" cy="6.5" r="2.1" />
    <circle cx="16" cy="6.5" r="2.1" />
    {/* two tubes */}
    <path d="M5.5 10v5a3 3 0 0 0 3 3H13M9.5 10v2.5a2 2 0 0 0 2 2H13" />
    {/* pump block with a water drop cut out */}
    <path
      {...solid}
      fillRule="evenodd"
      d="M15.2 13h3.6a2.2 2.2 0 0 1 2.2 2.2v3.6a2.2 2.2 0 0 1-2.2 2.2h-3.6a2.2 2.2 0 0 1-2.2-2.2v-3.6a2.2 2.2 0 0 1 2.2-2.2ZM17 14.6c1.2 1.4 1.8 2.4 1.8 3.2a1.8 1.8 0 0 1-3.6 0c0-.8.6-1.8 1.8-3.2Z"
    />
  </Svg>
);

export const FanIcon: CategoryIcon = ({ className }) => (
  <Svg className={className}>
    <circle cx="12" cy="12" r="9" />
    {[0, 90, 180, 270].map((angle) => (
      <path
        key={angle}
        {...solid}
        transform={`rotate(${angle} 12 12)`}
        d="M12 12c-.6-2.8.4-5.2 2.8-6 1.4 1.8 1 4.4-2.8 6Z"
      />
    ))}
    <circle cx="12" cy="12" r="1.5" {...solid} />
  </Svg>
);

/** Red 2×2 grid shown before the section title. */
export function CategoryGridMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      {/* Optical offset: symmetric grid (centre 12.0); lifted to the middle of the Thai line incl. tone marks. */}
      <g transform="translate(0 -0.9)">
        <rect x="2" y="2" width="9" height="9" rx="2.4" fill="currentColor" />
        <rect x="13" y="2" width="9" height="9" rx="2.4" fill="currentColor" />
        <rect x="2" y="13" width="9" height="9" rx="2.4" fill="currentColor" />
        <rect x="13" y="13" width="9" height="9" rx="2.4" fill="currentColor" />
      </g>
    </svg>
  );
}
