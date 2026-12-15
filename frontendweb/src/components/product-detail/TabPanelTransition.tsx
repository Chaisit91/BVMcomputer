import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '../../lib/cn';

interface TabPanelTransitionProps {
  /** Identifies the active panel — a new value swaps the content and replays the entrance. */
  panelKey: string;
  className?: string;
  children: ReactNode;
}

/**
 * Smooth swap between tab panels. The new panel fades in while sliding up a few pixels (the old one is replaced at
 * once, so two panels are never on screen together), and the area grows or shrinks to the new panel's height
 * instead of the content below jumping. Switching again mid-animation just restarts it on the newest panel.
 */
export function TabPanelTransition({ panelKey, className, children }: TabPanelTransitionProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  // Measured height of the panel; null until it's measured, so the first render is plain auto height.
  const [height, setHeight] = useState<number | null>(null);

  // Follow the panel's height (tab switch, window resize, late-loading content).
  useEffect(() => {
    const element = contentRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setHeight(entry.contentRect.height));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      style={height === null ? undefined : { height }}
      className={cn('overflow-hidden transition-[height] duration-200 ease-out motion-reduce:transition-none', className)}
    >
      <div ref={contentRef}>
        <div key={panelKey} className="animate-tab-in motion-reduce:animate-none">
          {children}
        </div>
      </div>
    </div>
  );
}
