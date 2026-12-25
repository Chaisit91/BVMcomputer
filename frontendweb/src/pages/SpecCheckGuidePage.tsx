import { useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Link } from 'react-router-dom';
import { FiChevronLeft, FiChevronRight, FiExternalLink, FiMaximize2, FiMonitor, FiX } from 'react-icons/fi';
import { InfoPageLayout } from '../components/layout/InfoPageLayout';
import { getSpecGuidePosters, type GuidePoster } from '../api/guidePosterApi';
import { specCheckShortcuts, specCheckSteps } from '../data/specCheckGuide';

type LoadStatus = 'loading' | 'error' | 'success';

/**
 * /guides/check-pc-spec — "วิธีตรวจสอบสเปคคอมพิวเตอร์", opened from the PC-upgrade sidebar.
 * Shows the posters an admin uploaded (see api/guidePosterApi.ts). With no posters, or if the
 * backend can't be reached, it shows the built-in text guide (data/specCheckGuide.ts) instead.
 */
export function SpecCheckGuidePage() {
  const [posters, setPosters] = useState<GuidePoster[]>([]);
  const [status, setStatus] = useState<LoadStatus>('loading');
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    getSpecGuidePosters()
      .then((result) => {
        if (cancelled) return;
        setPosters(result);
        setStatus('success');
      })
      .catch(() => {
        if (!cancelled) setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const hasPosters = status === 'success' && posters.length > 0;

  return (
    <InfoPageLayout
      title="วิธีตรวจสอบสเปคคอมพิวเตอร์"
      icon={FiMonitor}
      description="เช็กสเปคคอมของคุณเองได้ง่าย ๆ ไม่ต้องติดตั้งโปรแกรม แล้วนำไปใช้วางแผนอัปเกรดได้ทันที"
    >
      {status === 'loading' && <PosterSkeleton />}

      {hasPosters && (
        <section aria-label="โปสเตอร์คู่มือตรวจสอบสเปคคอม" className={posters.length > 1 ? 'grid grid-cols-1 gap-5 md:grid-cols-2' : 'grid grid-cols-1'}>
          {posters.map((poster, index) => (
            <PosterCard key={poster.id} poster={poster} single={posters.length === 1} onOpen={() => setOpenIndex(index)} />
          ))}
        </section>
      )}

      {status !== 'loading' && !hasPosters && <TextGuide />}

      {status !== 'loading' && <UpgradeCta />}

      {hasPosters && (
        <PosterLightbox posters={posters} index={openIndex} onIndexChange={setOpenIndex} />
      )}
    </InfoPageLayout>
  );
}

function PosterSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[760px] animate-pulse rounded-2xl bg-white p-4 shadow-card" aria-hidden="true">
      <div className="aspect-[3/4] w-full rounded-xl bg-slate-100" />
      <div className="mt-4 h-4 w-1/2 rounded bg-slate-100" />
    </div>
  );
}

function PosterCard({ poster, single, onOpen }: { poster: GuidePoster; single: boolean; onOpen: () => void }) {
  const label = poster.title || 'โปสเตอร์คู่มือตรวจสอบสเปคคอม';
  return (
    <article className={`flex flex-col overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-card ${single ? 'mx-auto w-full max-w-[760px]' : ''}`}>
      <button
        type="button"
        onClick={onOpen}
        aria-label={`ดูภาพขยาย ${label}`}
        className="group relative block w-full cursor-zoom-in bg-slate-50 outline-none focus-visible:ring-2 focus-visible:ring-brand"
      >
        <img src={poster.imageUrl} alt={label} loading="lazy" className="block h-auto w-full" />
        <span className="absolute right-3 top-3 flex items-center gap-1.5 rounded-full bg-ink/70 px-3 py-1.5 text-xs font-semibold text-white opacity-0 backdrop-blur-sm transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
          <FiMaximize2 size={13} aria-hidden="true" />
          ดูภาพขยาย
        </span>
      </button>

      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
        <div className="min-w-0">
          {poster.title && <h2 className="text-base font-bold leading-snug text-ink">{poster.title}</h2>}
          {poster.subtitle && <p className="mt-0.5 text-sm text-slate-500">{poster.subtitle}</p>}
        </div>
        <a
          href={poster.imageUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-sm font-semibold text-ink transition-colors hover:border-brand hover:text-brand"
        >
          <FiExternalLink size={15} aria-hidden="true" />
          เปิดภาพเต็ม
        </a>
      </div>
    </article>
  );
}

function PosterLightbox({
  posters,
  index,
  onIndexChange,
}: {
  posters: GuidePoster[];
  index: number | null;
  onIndexChange: (index: number | null) => void;
}) {
  const poster = index === null ? null : posters[index];
  const many = posters.length > 1;
  const step = (delta: number) => {
    if (index === null) return;
    onIndexChange((index + delta + posters.length) % posters.length);
  };

  return (
    <Dialog.Root open={poster !== null} onOpenChange={(open) => !open && onIndexChange(null)}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-ink/85 backdrop-blur-sm" />
        <Dialog.Content
          className="fixed inset-0 z-50 flex items-center justify-center p-4 outline-none sm:p-8"
          onKeyDown={(event) => {
            if (!many) return;
            if (event.key === 'ArrowRight') step(1);
            if (event.key === 'ArrowLeft') step(-1);
          }}
          aria-describedby={undefined}
        >
          <Dialog.Title className="sr-only">{poster?.title || 'โปสเตอร์คู่มือตรวจสอบสเปคคอม'}</Dialog.Title>
          {poster && (
            <img
              src={poster.imageUrl}
              alt={poster.title || 'โปสเตอร์คู่มือตรวจสอบสเปคคอม'}
              className="max-h-full max-w-full rounded-lg object-contain shadow-2xl"
            />
          )}

          <Dialog.Close
            aria-label="ปิด"
            className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
          >
            <FiX size={22} aria-hidden="true" />
          </Dialog.Close>

          {many && (
            <>
              <button
                type="button"
                aria-label="โปสเตอร์ก่อนหน้า"
                onClick={() => step(-1)}
                className="absolute left-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-brand"
              >
                <FiChevronLeft size={24} aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="โปสเตอร์ถัดไป"
                onClick={() => step(1)}
                className="absolute right-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-brand"
              >
                <FiChevronRight size={24} aria-hidden="true" />
              </button>
              <p className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white">
                {(index ?? 0) + 1} / {posters.length}
              </p>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function TextGuide() {
  return (
    <>
      <section aria-labelledby="spec-shortcuts-title" className="rounded-2xl bg-gradient-to-br from-brand to-red-700 p-5 text-white shadow-card sm:p-6">
        <h2 id="spec-shortcuts-title" className="text-lg font-bold">ทางลัดที่ใช้บ่อย (Windows)</h2>
        <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {specCheckShortcuts.map((shortcut) => (
            <li key={shortcut.keys} className="rounded-xl bg-white/10 p-3.5 backdrop-blur-sm">
              <kbd className="inline-block rounded-md bg-white px-2 py-1 font-mono text-[13px] font-bold text-brand">{shortcut.keys}</kbd>
              <p className="mt-2 text-sm font-semibold">{shortcut.label}</p>
              <p className="text-xs text-white/80">ดู: {shortcut.detail}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="วิธีเช็กสเปคแต่ละชิ้น" className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {specCheckSteps.map((item, index) => {
          const Icon = item.icon;
          return (
            <article key={item.id} className="flex flex-col rounded-2xl border border-slate-100 bg-white p-5 shadow-card">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-50 text-brand">
                  <Icon size={22} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-brand">ขั้นที่ {index + 1}</p>
                  <h2 className="text-base font-bold leading-snug text-ink">{item.title}</h2>
                </div>
              </div>

              <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-[13px] leading-relaxed text-slate-600">
                <span className="font-semibold text-ink">สิ่งที่ต้องจด: </span>
                {item.lookFor}
              </p>

              <ol className="mt-3 flex flex-col gap-2">
                {item.steps.map((text, stepIndex) => (
                  <li key={text} className="flex gap-2.5 text-sm leading-relaxed text-ink">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand text-[11px] font-bold text-white">
                      {stepIndex + 1}
                    </span>
                    <span>{text}</span>
                  </li>
                ))}
              </ol>

              {item.tip && (
                <p className="mt-3 border-t border-slate-100 pt-3 text-[13px] leading-relaxed text-slate-500">
                  <span className="font-semibold text-emerald-600">เคล็ดลับ: </span>
                  {item.tip}
                </p>
              )}
            </article>
          );
        })}
      </section>
    </>
  );
}

function UpgradeCta() {
  return (
    <section className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-brand/20 bg-red-50/60 p-5 sm:flex-row sm:items-center">
      <div>
        <h2 className="text-base font-bold text-ink">ได้สเปคครบแล้ว? ให้ AI ช่วยวางแผนอัปเกรด</h2>
        <p className="mt-0.5 text-sm text-slate-500">กรอกสเปคที่จดไว้ แล้วรับคำแนะนำชิ้นส่วนที่คุ้มที่สุดตามงบของคุณ</p>
      </div>
      <Link
        to="/upgrade-pc"
        className="flex h-10 shrink-0 items-center rounded-xl bg-brand px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-dark"
      >
        ไปหน้าอัปเกรดคอม →
      </Link>
    </section>
  );
}
