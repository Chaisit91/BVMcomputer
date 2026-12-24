import { BsTools } from 'react-icons/bs';
import { Container } from '../ui/Container';
import { useCategoryHeroImage } from '../../hooks/useCategoryHeroImage';

/** Admin-managed background photo comes from the Banner system (see "จัดการโฆษณาและแบนเนอร์"
 * → "แบนเนอร์หัวหน้าเพจ" → "จัดสเปคคอม" in admin-web). Falls back to the plain gradient when absent. */
export function BuildHeroBanner() {
  const imageUrl = useCategoryHeroImage('build');

  return (
    <section className="bg-slate-50 pt-6">
      <Container>
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-ink via-ink-light to-brand-dark px-6 py-14 sm:px-12 sm:py-16">
          {imageUrl ? (
            <>
              <img src={imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-r from-ink/90 via-ink/60 to-transparent" />
            </>
          ) : (
            <>
              <div className="pointer-events-none absolute -right-10 -top-10 h-72 w-72 rounded-full bg-brand/30 blur-3xl" />
              <div className="pointer-events-none absolute -bottom-24 left-1/4 h-72 w-72 rounded-full bg-sky-500/10 blur-3xl" />
              {/* Large decorative wrench glyph, not a copy of any real product photo/logo. */}
              <BsTools
                className="pointer-events-none absolute -right-6 bottom-0 hidden text-white/10 sm:block"
                size={200}
                aria-hidden="true"
              />
            </>
          )}

          <div className="relative flex max-w-xl flex-col gap-3">
            <span className="w-fit rounded-full bg-brand px-3 py-1 text-xs font-semibold text-white">
              PC BUILDER
            </span>
            <h1 className="text-4xl font-extrabold leading-none text-white sm:text-5xl">
              จัดสเปคคอม
              <span className="mt-1 block text-lg font-semibold uppercase tracking-wide text-slate-300 sm:text-xl">
                Build It Your Way
              </span>
            </h1>
            <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
              เลือกชิ้นส่วนทีละขั้นตอน ระบบช่วยกรองให้เข้ากัน (เช่น เมนบอร์ดตาม socket ของซีพียู)
              พร้อมสรุปราคารวมแบบเรียลไทม์ ก่อนเพิ่มทั้งชุดลงตะกร้า
            </p>
          </div>
        </div>
      </Container>
    </section>
  );
}
