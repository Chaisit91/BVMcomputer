import { FiArrowRight } from 'react-icons/fi';
import { Link } from 'react-router-dom';
import { Container } from '../ui/Container';
import { SectionHeader } from '../ui/SectionHeader';
import { TrophySolidIcon } from '../ui/SectionIcons';

/**
 * Homepage "สินค้าขายดี" — header only for now (between สินค้ามาใหม่ and บทความและรีวิว).
 * TODO(backend): add the product grid once there is a best-sellers endpoint (e.g. GET /api/public/products/best-sellers)
 * and point "ดูทั้งหมด" at a dedicated page; until then it opens /popular, the closest existing listing.
 */
export function BestSellersSection() {
  return (
    <section id="best-sellers" aria-labelledby="best-sellers-title" className="bg-slate-50 pb-10">
      <Container>
        <SectionHeader
          icon={TrophySolidIcon}
          title="สินค้าขายดี"
          titleId="best-sellers-title"
          action={
            <Link
              to="/popular"
              className="group/all flex shrink-0 items-center gap-1 text-[13.5px] font-semibold text-[#DC2626]"
            >
              ดูทั้งหมด
              <FiArrowRight aria-hidden="true" className="transition-transform duration-300 group-hover/all:translate-x-1" />
            </Link>
          }
        />
      </Container>
    </section>
  );
}
