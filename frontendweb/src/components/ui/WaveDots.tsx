import { useState, type PointerEvent } from 'react';
import { cn } from '../../lib/cn';

interface WaveDotsProps {
  count: number;
  activeIndex: number;
  onSelect: (index: number) => void;
  /** Accessible name for each dot, e.g. (i) => `ไปที่แบนเนอร์ที่ ${i + 1}`. */
  label: (index: number) => string;
  className?: string;
  /** 'md' (default): 11px dots, 30px capsule — hero banner. 'sm': 6px dots, 24px capsule — small promo boxes. */
  size?: 'md' | 'sm';
}

const SIZES = {
  md: {
    row: 'gap-2.5 px-3 py-2',
    // The visible dot is tiny; this invisible box is what you click or tap: half the gap (5px) on each side and
    // 24px tall for a mouse, wider (12px each side) and 40px tall for a finger. The finger box's extra height is
    // cancelled with a negative margin, so the dots sit at the same height on every device.
    button:
      "relative flex h-6 items-center outline-none after:absolute after:-inset-x-[5px] after:inset-y-0 after:content-[''] focus-visible:[&>span]:ring-2 focus-visible:[&>span]:ring-white [@media(pointer:coarse)]:-my-2 [@media(pointer:coarse)]:h-10 [@media(pointer:coarse)]:after:-inset-x-3",
    dot: 'h-[11px]',
    active: 'w-[30px] bg-[#DC2626] shadow-[0_0_12px_rgba(220,38,38,0.75)]',
    idle: 'w-[11px]',
    tones: ['bg-white', 'bg-white/80', 'bg-white/65'],
  },
  sm: {
    row: 'gap-2 px-2 py-1',
    // Same idea at the small size: 4px each side and 20px tall for a mouse, 40px tall for a finger.
    button:
      "relative flex h-5 items-center outline-none after:absolute after:-inset-x-1 after:inset-y-0 after:content-[''] focus-visible:[&>span]:ring-2 focus-visible:[&>span]:ring-white [@media(pointer:coarse)]:-my-2.5 [@media(pointer:coarse)]:h-10 [@media(pointer:coarse)]:after:-inset-x-2.5",
    dot: 'h-[6px]',
    active: 'w-[24px] bg-[#DC2626] shadow-[0_0_10px_rgba(220,38,38,0.6)]',
    idle: 'w-[6px]',
    tones: ['bg-white', 'bg-white/75', 'bg-white/55'],
  },
} as const;

// One easing for every change: slight overshoot, so the active capsule stretches/shrinks like liquid
// and the hover wave swells softly instead of snapping.
const FLUID = 'duration-[450ms] ease-[cubic-bezier(0.34,1.56,0.64,1)]';

/**
 * Slider pagination with a "dock wave": the dot under the mouse grows to 1.5× and turns white, its two
 * neighbours to 1.25×, and the swell follows the pointer from dot to dot. The active dot is a red
 * capsule. Scaling is a transform, so nothing around the dots moves. Hover only reacts to a real
 * mouse — a tap on a phone never leaves a dot stuck enlarged.
 */
export function WaveDots({ count, activeIndex, onSelect, label, className, size = 'md' }: WaveDotsProps) {
  const look = SIZES[size];
  const [hovered, setHovered] = useState<number | null>(null);

  const hoverWithMouse = (index: number) => (e: PointerEvent) => {
    if (e.pointerType === 'mouse') setHovered(index);
  };

  return (
    <div
      className={cn(
        'flex items-center justify-center drop-shadow-[0_2px_6px_rgba(0,0,0,0.4)]',
        look.row,
        className,
      )}
      onPointerLeave={() => setHovered(null)}
    >
      {Array.from({ length: count }, (_, index) => {
        const active = index === activeIndex;
        const distance = hovered === null ? null : Math.abs(index - hovered);
        const scale = distance === 0 ? 'scale-150' : distance === 1 ? 'scale-125' : 'scale-100';
        return (
          <button
            key={index}
            type="button"
            aria-label={label(index)}
            aria-current={active}
            onClick={() => onSelect(index)}
            onPointerEnter={hoverWithMouse(index)}
            className={look.button}
          >
            <span
              className={cn(
                'block rounded-full transition-[width,transform,background-color,box-shadow]',
                look.dot,
                FLUID,
                scale,
                active
                  ? look.active
                  : cn(look.idle, 'shadow-none', look.tones[distance === 0 ? 0 : distance === 1 ? 1 : 2]),
              )}
            />
          </button>
        );
      })}
    </div>
  );
}
