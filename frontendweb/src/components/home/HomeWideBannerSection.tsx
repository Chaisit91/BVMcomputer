import { Container } from '../ui/Container';

/**
 * Homepage full-width promo banner between สินค้าขายดี and บทความและรีวิว — background only for now
 * (dark → deep red → brand red, with soft red/orange light for depth). Text, artwork and a CTA go inside later.
 * Desktop is 210px tall (≈ 6.55:1 at full container width); below lg it keeps that ratio but never drops under
 * 130px so it doesn't turn into a thin strip on phones.
 * TODO(backend): swap the gradient for an admin-managed banner image once there is a banner type for this slot.
 */
export function HomeWideBannerSection() {
  return (
    <section aria-hidden="true" className="bg-slate-50 pb-10">
      <Container>
        <div className="relative aspect-[6.55/1] min-h-[130px] w-full overflow-hidden rounded-[10px] bg-gradient-to-r from-[#18181B] via-[#7F1D1D] to-[#DC2626] shadow-sm lg:aspect-auto lg:h-[210px]">
          <span className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_82%_20%,rgba(249,115,22,0.35),transparent_55%)]" />
          <span className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_45%_110%,rgba(220,38,38,0.35),transparent_60%)]" />
          <span className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.06),transparent_45%)]" />
        </div>
      </Container>
    </section>
  );
}
