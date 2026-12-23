import { Container } from '../ui/Container';
import { leftMiniPromoSlides, rightMiniPromoSlides } from '../../data/miniPromoSlides';
import { MiniPromoSlider } from './MiniPromoSlider';

/**
 * Two promo boxes side by side between "สินค้ายอดนิยม" and the special deals. Each box is its own
 * slider with its own campaigns, timer (4 s / 4.5 s, so they don't change in step) and controls.
 */
export function DualPromoSection() {
  return (
    <section className="bg-slate-50 pb-10" aria-label="โปรโมชั่นแนะนำ">
      <Container>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <MiniPromoSlider slides={leftMiniPromoSlides} label="โปรโมชั่นชิ้นส่วนคอม" intervalMs={4000} />
          <MiniPromoSlider slides={rightMiniPromoSlides} label="โปรโมชั่นคอมพร้อมใช้" intervalMs={4500} />
        </div>
      </Container>
    </section>
  );
}
