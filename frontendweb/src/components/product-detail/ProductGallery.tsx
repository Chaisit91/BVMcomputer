import { useEffect, useState } from 'react';
import type { IconType } from 'react-icons';
import { FiChevronLeft, FiChevronRight, FiMaximize2, FiX } from 'react-icons/fi';
import { cn } from '../../lib/cn';

interface ProductGalleryProps {
  /** Every photo of the product, primary first. Empty = the category icon stands in. */
  imageUrls: string[];
  fallbackIcon: IconType;
  productName: string;
}

// The product page's photos: thumbnails beside a large view, arrows to step
// through them, and a full-screen view.
export function ProductGallery({ imageUrls, fallbackIcon: Icon, productName }: ProductGalleryProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const count = imageUrls.length;
  const active = imageUrls[Math.min(activeIndex, Math.max(0, count - 1))];

  // Another product (same page component, new photos) starts from its first photo.
  const key = imageUrls.join('|');
  useEffect(() => setActiveIndex(0), [key]);

  useEffect(() => {
    if (!zoomed) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setZoomed(false);
      if (event.key === 'ArrowLeft') goTo(-1);
      if (event.key === 'ArrowRight') goTo(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const goTo = (offset: number) => {
    if (count > 1) setActiveIndex((current) => (current + offset + count) % count);
  };

  const arrows = (dark = false) =>
    count > 1 && (
      <>
        <button
          type="button"
          aria-label="รูปก่อนหน้า"
          onClick={() => goTo(-1)}
          className={cn(
            'absolute left-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full shadow-sm transition-colors',
            dark ? 'bg-white/15 text-white hover:bg-white/25' : 'bg-white text-slate-500 hover:bg-slate-50',
          )}
        >
          <FiChevronLeft size={18} aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="รูปถัดไป"
          onClick={() => goTo(1)}
          className={cn(
            'absolute right-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full shadow-sm transition-colors',
            dark ? 'bg-white/15 text-white hover:bg-white/25' : 'bg-white text-slate-500 hover:bg-slate-50',
          )}
        >
          <FiChevronRight size={18} aria-hidden="true" />
        </button>
      </>
    );

  return (
    <div className="flex gap-3">
      {count > 1 && (
        <div className="hidden max-h-[520px] shrink-0 flex-col gap-2 overflow-y-auto pr-1 sm:flex">
          {imageUrls.map((url, index) => (
            <button
              key={url}
              type="button"
              onClick={() => setActiveIndex(index)}
              aria-label={`รูปสินค้า ${index + 1}`}
              aria-current={index === activeIndex}
              className={cn(
                'flex h-16 w-16 shrink-0 items-center justify-center rounded-lg border bg-white transition-colors',
                index === activeIndex ? 'border-brand ring-2 ring-brand/20' : 'border-slate-200 hover:border-slate-300',
              )}
            >
              <img src={url} alt="" loading="lazy" className="h-full w-full rounded-lg object-contain p-1" />
            </button>
          ))}
        </div>
      )}

      <div className="relative flex aspect-square flex-1 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-white p-6">
        {active && (
          <button
            type="button"
            aria-label="ดูรูปขยาย"
            onClick={() => setZoomed(true)}
            className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white text-slate-500 shadow-sm transition-colors hover:bg-slate-50"
          >
            <FiMaximize2 size={16} aria-hidden="true" />
          </button>
        )}
        {arrows()}
        {active ? (
          <img src={active} alt={productName} className="h-full w-full object-contain" />
        ) : (
          <Icon size={140} className="text-slate-200" aria-hidden="true" />
        )}
        {count > 1 && (
          <span className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-slate-900/60 px-2.5 py-0.5 text-xs text-white">
            {activeIndex + 1} / {count}
          </span>
        )}
      </div>

      {zoomed && active && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={productName}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-6"
          onClick={() => setZoomed(false)}
        >
          <div className="relative flex h-full w-full max-w-5xl items-center justify-center" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              aria-label="ปิด"
              onClick={() => setZoomed(false)}
              className="absolute right-0 top-0 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
            >
              <FiX size={20} aria-hidden="true" />
            </button>
            {arrows(true)}
            <img src={active} alt={productName} className="max-h-full max-w-full rounded-xl bg-white object-contain" />
          </div>
        </div>
      )}
    </div>
  );
}
