import { Suspense, lazy, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FiLoader, FiX } from 'react-icons/fi';
import { Build3DErrorBoundary } from '../../components/build/Build3DErrorBoundary';
import type { StepId } from '../../types/build';

// three.js is only downloaded when this page opens.
const Build3DViewer = lazy(() => import('../../components/build/Build3DViewer'));

const STEPS: StepId[] = ['cpu', 'motherboard', 'gpu', 'ram', 'storage', 'psu', 'case', 'cooling'];

/** The link the build popup opens in a new tab: one query parameter per picked part. */
export function buildShowroomUrl(selected: Partial<Record<StepId, string>>): string {
  const params = new URLSearchParams();
  for (const step of STEPS) {
    const id = selected[step];
    if (id) params.set(step, id);
  }
  return `/build/3d?${params.toString()}`;
}

/**
 * Full-tab 3D view of a build (/build/3d?cpu=…&gpu=…), opened from the build popup's
 * "ดูเครื่องแบบ 3D": the assembled PC large, on a display stand, over a white backdrop
 * with the shop's logo.
 */
export function BuildShowroomPage() {
  const [params] = useSearchParams();
  const query = params.toString();
  const selected = useMemo(() => {
    const picked: Partial<Record<StepId, string>> = {};
    for (const step of STEPS) {
      const id = params.get(step);
      if (id) picked[step] = id;
    }
    return picked;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);
  const hasParts = Object.keys(selected).length > 0;

  return (
    <div className="relative flex h-screen flex-col overflow-hidden bg-white">
      {/* Backdrop: soft studio light, the shop's logo large and faint, a floor glow under the stand. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_35%,#ffffff_0%,#f8fafc_45%,#eef1f5_100%)]" />
        <div className="absolute inset-0 flex select-none items-center justify-center">
          <div className="flex items-center gap-[2.5vw] opacity-[0.07]">
            <span className="flex h-[16vw] w-[16vw] items-center justify-center rounded-[3vw] bg-brand text-[11vw] font-black leading-none text-white">
              B
            </span>
            <span className="text-[13vw] font-black leading-none tracking-tight text-ink">
              BVM <span className="text-brand">COMPUTER</span>
            </span>
          </div>
        </div>
        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-slate-200/70 to-transparent" />
      </div>

      <header className="relative z-10 flex shrink-0 items-center justify-between gap-3 px-5 py-4 sm:px-8">
        <Link to="/" className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand text-lg font-bold text-white">B</span>
          <span className="text-xl font-bold tracking-tight text-ink">
            BVM <span className="text-brand">COMPUTER</span>
          </span>
        </Link>
        <h1 className="hidden text-base font-bold text-ink sm:block">เครื่องที่คุณจัดสเปค</h1>
        <button
          type="button"
          onClick={() => window.close()}
          className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-white/80 px-4 py-2 text-sm font-semibold text-ink backdrop-blur transition-colors hover:bg-slate-50"
        >
          <FiX size={16} aria-hidden="true" />
          ปิดแท็บนี้
        </button>
      </header>

      <main className="relative z-10 flex min-h-0 flex-1 flex-col px-2 pb-4 sm:px-6">
        {hasParts ? (
          <Build3DErrorBoundary>
            <Suspense
              fallback={
                <div className="flex flex-1 items-center justify-center">
                  <FiLoader size={32} className="animate-spin text-brand" aria-hidden="true" />
                </div>
              }
            >
              <Build3DViewer selected={selected} mode="showroom" />
            </Suspense>
          </Build3DErrorBoundary>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
            <p className="text-sm text-slate-500">ไม่มีชิ้นส่วนที่เลือก</p>
            <Link to="/build" className="rounded-md bg-brand px-5 py-2 text-sm font-semibold text-white hover:bg-brand-dark">
              ไปหน้าจัดสเปค
            </Link>
          </div>
        )}
      </main>
    </div>
  );
}
