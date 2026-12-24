import { forwardRef, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { BsChatDotsFill } from 'react-icons/bs';
import { cn } from '../../lib/cn';

interface ChatLauncherButtonProps {
  unreadCount: number;
  hidden: boolean;
  onClick: () => void;
}

const STORAGE_KEY = 'bvmcomputer.chat-launcher-position';
const EDGE_MARGIN = 16;
/** Pointer has to move at least this far before a press counts as a drag instead of a click. */
const DRAG_THRESHOLD_PX = 6;

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

/** Keeps the button fully on screen — called on drag-end and on window resize. */
function clampPosition(pos: { x: number; y: number }, size: { width: number; height: number }) {
  return {
    x: clamp(pos.x, EDGE_MARGIN, window.innerWidth - size.width - EDGE_MARGIN),
    y: clamp(pos.y, EDGE_MARGIN, window.innerHeight - size.height - EDGE_MARGIN),
  };
}

/** After a drag, snaps to whichever side (left/right) is nearer — like a Messenger chat bubble —
 * instead of leaving the button floating wherever the pointer happened to let go. */
function snapToNearestEdge(pos: { x: number; y: number }, size: { width: number; height: number }) {
  const buttonCenterX = pos.x + size.width / 2;
  const x = buttonCenterX < window.innerWidth / 2 ? EDGE_MARGIN : window.innerWidth - size.width - EDGE_MARGIN;
  return { x, y: clamp(pos.y, EDGE_MARGIN, window.innerHeight - size.height - EDGE_MARGIN) };
}

function loadStoredPosition(): { x: number; y: number } | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (typeof parsed?.x === 'number' && typeof parsed?.y === 'number') return parsed;
  } catch {
    /* corrupt or inaccessible storage — fall back to the default corner */
  }
  return null;
}

/**
 * Floating "ปรึกษาแอดมิน" button — `position: fixed` and draggable anywhere on screen (like a
 * Messenger chat bubble). Remembers where it was left (localStorage) across pages and reloads.
 * Icon-only on phones so it covers as little of the page as possible.
 */
export const ChatLauncherButton = forwardRef<HTMLButtonElement, ChatLauncherButtonProps>(
  ({ unreadCount, hidden, onClick }, forwardedRef) => {
    const buttonRef = useRef<HTMLButtonElement | null>(null);
    const [position, setPosition] = useState<{ x: number; y: number } | null>(null);
    // Disables the snap-back transition while actively dragging (1:1 with the pointer), then
    // re-enables it right as the button snaps to the nearest edge on release.
    const [isDragging, setIsDragging] = useState(false);
    const dragState = useRef<{ startX: number; startY: number; originX: number; originY: number; dragged: boolean } | null>(null);

    // Real side effect: place the button on mount — a remembered spot if there is one, otherwise
    // the default bottom-right corner (computed from the button's actual rendered size).
    useEffect(() => {
      const el = buttonRef.current;
      if (!el) return;
      const size = el.getBoundingClientRect();
      const stored = loadStoredPosition();
      const fallback = { x: window.innerWidth - size.width - EDGE_MARGIN, y: window.innerHeight - size.height - EDGE_MARGIN };
      setPosition(clampPosition(stored ?? fallback, size));
    }, []);

    // Real side effect: keep the button on screen if the window is resized/rotated.
    useEffect(() => {
      const onResize = () => {
        const el = buttonRef.current;
        if (!el) return;
        setPosition((prev) => (prev ? clampPosition(prev, el.getBoundingClientRect()) : prev));
      };
      window.addEventListener('resize', onResize);
      return () => window.removeEventListener('resize', onResize);
    }, []);

    const handlePointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
      if (event.button !== undefined && event.button !== 0) return;
      const el = buttonRef.current;
      if (!el || !position) return;
      el.setPointerCapture(event.pointerId);
      dragState.current = { startX: event.clientX, startY: event.clientY, originX: position.x, originY: position.y, dragged: false };
    };

    const handlePointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
      const drag = dragState.current;
      const el = buttonRef.current;
      if (!drag || !el) return;
      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;
      if (!drag.dragged && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
      if (!drag.dragged) setIsDragging(true);
      drag.dragged = true;
      setPosition(clampPosition({ x: drag.originX + dx, y: drag.originY + dy }, el.getBoundingClientRect()));
    };

    const handlePointerUp = (event: ReactPointerEvent<HTMLButtonElement>) => {
      const drag = dragState.current;
      dragState.current = null;
      if (!drag) return;
      buttonRef.current?.releasePointerCapture(event.pointerId);
      if (drag.dragged) {
        const el = buttonRef.current;
        setIsDragging(false);
        setPosition((prev) => {
          if (!prev || !el) return prev;
          const snapped = snapToNearestEdge(prev, el.getBoundingClientRect());
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(snapped));
          } catch {
            /* storage full/unavailable — position just won't persist, no functional loss */
          }
          return snapped;
        });
      } else {
        onClick();
      }
    };

    return (
      <button
        ref={(node) => {
          buttonRef.current = node;
          if (typeof forwardedRef === 'function') forwardedRef(node);
          else if (forwardedRef) forwardedRef.current = node;
        }}
        type="button"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        aria-label={unreadCount > 0 ? `ปรึกษาแอดมิน (ข้อความใหม่ ${unreadCount} ข้อความ)` : 'ปรึกษาแอดมิน'}
        aria-hidden={hidden || undefined}
        tabIndex={hidden ? -1 : undefined}
        title="ปรึกษาแอดมิน"
        style={position ? { left: position.x, top: position.y, right: 'auto', bottom: 'auto' } : undefined}
        className={cn(
          'fixed bottom-4 right-4 z-40 flex h-11 w-11 touch-none select-none items-center justify-center gap-1.5 rounded-full bg-brand text-xs font-semibold text-white shadow-[0_8px_24px_-6px_rgba(226,0,26,0.55)] transition-[opacity,transform,background-color] duration-200 hover:bg-brand-dark focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/30 motion-reduce:transition-none sm:h-10 sm:w-auto sm:px-4',
          !isDragging && 'transition-[opacity,transform,background-color,left,top]',
          hidden ? 'pointer-events-none translate-y-2 scale-90 opacity-0' : 'translate-y-0 scale-100',
          !hidden && (position ? 'opacity-100' : 'opacity-0'),
        )}
      >
        <BsChatDotsFill size={16} aria-hidden="true" />
        <span className="hidden sm:inline">ปรึกษาแอดมิน</span>
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full border-2 border-white bg-ink px-1 text-[9px] font-bold leading-none">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>
    );
  },
);
ChatLauncherButton.displayName = 'ChatLauncherButton';
