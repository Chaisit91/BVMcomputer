import { useEffect } from 'react';
import { FiArrowRight, FiCheckCircle } from 'react-icons/fi';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { CategoryProductCard } from '../../components/category/CategoryProductCard';
import { InfoPageLayout } from '../../components/layout/InfoPageLayout';
import { GuideCard } from '../../components/upgrade/UpgradeArticles';
import { resolvePick, upgradeGuides, type UpgradeGuide } from '../../data/upgrade/upgradeGuides';
import { fetchCategoryProducts } from '../../features/catalog/catalogSlice';
import { formatTHB } from '../../lib/format';

/** /guides/upgrade/:guideId — opened from "บทความแนะนำสำหรับการอัปเกรด". Advice is fixed text; the products are live stock. */
export function UpgradeGuidePage() {
  const { guideId } = useParams();
  const guide = upgradeGuides.find((g) => g.id === guideId);
  return guide ? <Guide guide={guide} /> : <Navigate to="/upgrade-pc" replace />;
}

function Guide({ guide }: { guide: UpgradeGuide }) {
  const dispatch = useAppDispatch();
  const { items, status } = useAppSelector((state) => state.catalog[guide.category]);

  useEffect(() => {
    void dispatch(fetchCategoryProducts({ slug: guide.category }));
  }, [dispatch, guide.category]);

  const groups = guide.picks.map((pick) => ({ pick, ...resolvePick(pick, items) })).filter((group) => group.count > 0);

  return (
    <InfoPageLayout title={guide.title.replace('\n', '')} icon={guide.icon} description={guide.description}>
      <section aria-labelledby="guide-tips" className="rounded-2xl border border-slate-100 bg-white p-5 shadow-card sm:p-6">
        <h2 id="guide-tips" className="text-lg font-bold text-ink">ดูอะไรบ้างก่อนเลือก</h2>
        <div className="mt-4 grid grid-cols-1 gap-x-8 gap-y-5 md:grid-cols-2">
          {guide.tips.map((tip) => (
            <div key={tip.title}>
              <h3 className="text-base font-semibold text-ink">{tip.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">{tip.text}</p>
            </div>
          ))}
        </div>
      </section>

      {groups.length === 0 && (status === 'loading' || status === 'idle') && (
        <div data-page-loading className="h-80 animate-pulse rounded-2xl bg-white" aria-label="กำลังโหลดสินค้า" />
      )}
      {groups.length === 0 && status === 'failed' && (
        <p className="rounded-2xl bg-white p-6 text-center text-sm text-slate-500">
          โหลดสินค้าแนะนำไม่สำเร็จ{' '}
          <button type="button" onClick={() => dispatch(fetchCategoryProducts({ slug: guide.category, force: true }))} className="font-semibold text-brand hover:underline">
            ลองใหม่
          </button>
        </p>
      )}

      {groups.map(({ pick, count, fromPrice, shown }) => (
        <section key={pick.title} aria-label={pick.title} className="rounded-2xl border border-slate-100 bg-white p-5 shadow-card sm:p-6">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-ink">{pick.title}</h2>
              <p className="mt-0.5 text-sm text-slate-500">{pick.suits}</p>
            </div>
            <p className="text-sm text-slate-500">
              พร้อมส่ง {count} รายการ เริ่มต้น <span className="text-base font-bold text-brand">{formatTHB(fromPrice)}</span>
            </p>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {shown.map((product) => (
              <CategoryProductCard key={product.id} slug={guide.category} product={product} />
            ))}
          </div>
        </section>
      ))}

      <section aria-labelledby="guide-check" className="rounded-2xl border border-slate-100 bg-white p-5 shadow-card sm:p-6">
        <h2 id="guide-check" className="text-lg font-bold text-ink">เช็กก่อนสั่งซื้อ</h2>
        <ul className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {guide.checklist.map((line) => (
            <li key={line} className="flex items-start gap-2 text-sm text-slate-600">
              <FiCheckCircle size={17} className="mt-0.5 shrink-0 text-emerald-500" aria-hidden="true" />
              {line}
            </li>
          ))}
        </ul>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link to="/upgrade-pc" className="flex h-10 items-center rounded-xl bg-brand px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-dark">
            กรอกสเปคให้ระบบเช็กความเข้ากัน
          </Link>
          <Link to={`/category/${guide.category}`} className="flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 px-5 text-sm font-semibold text-ink transition-colors hover:border-brand hover:text-brand">
            ดู{guide.categoryName}ทั้งหมดในร้าน
            <FiArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>
      </section>

      <section aria-label="บทความอื่น" className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        {upgradeGuides.filter((other) => other.id !== guide.id).map((other) => (
          <GuideCard key={other.id} guide={other} />
        ))}
      </section>
    </InfoPageLayout>
  );
}
