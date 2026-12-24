import { useAppSelector } from '../../app/hooks';
import { Container } from '../ui/Container';
import { MiniPromoSlider } from './MiniPromoSlider';

/**
 * Two promo boxes side by side between "สินค้ายอดนิยม" and the special deals. Each box is its own
 * slider with its own campaigns, timer (4 s / 4.5 s, so they don't change in step) and controls.
 * Slides come from the admin-managed banners of type mini_promo_left/mini_promo_right (see
 * homeSlice/homeApi) — content_moderator edits them from "จัดการโฆษณาและแบนเนอร์" in admin-web.
 */
export function DualPromoSection() {
  const miniPromoLeft = useAppSelector((state) => state.home.miniPromoLeft);
  const miniPromoRight = useAppSelector((state) => state.home.miniPromoRight);

  if (miniPromoLeft.length === 0 && miniPromoRight.length === 0) return null;

  return (
    <section className="bg-slate-50 pb-10" aria-label="โปรโมชั่นแนะนำ">
      <Container>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {miniPromoLeft.length > 0 && (
            <MiniPromoSlider slides={miniPromoLeft} label="โปรโมชั่นชิ้นส่วนคอม" intervalMs={4000} />
          )}
          {miniPromoRight.length > 0 && (
            <MiniPromoSlider slides={miniPromoRight} label="โปรโมชั่นคอมพร้อมใช้" intervalMs={4500} />
          )}
        </div>
      </Container>
    </section>
  );
}
