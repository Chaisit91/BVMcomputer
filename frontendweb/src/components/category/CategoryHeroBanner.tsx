import type { IconType } from 'react-icons';
import { Container } from '../ui/Container';
import { useCategoryHeroImage } from '../../hooks/useCategoryHeroImage';

interface CategoryHeroBannerProps {
  icon: IconType;
  categorySlug: string;
  tag: string;
  title: string;
  subtitle: string;
  description: string;
}

/**
 * Hero banner at the top of every category page — text comes from categoryConfigs; the
 * background photo (if an admin has uploaded one for this slug) comes from the Banner system
 * (see "จัดการโฆษณาและแบนเนอร์" → "แบนเนอร์หัวหน้าเพจ" in admin-web). Falls back to the plain
 * gradient + decorative icon when no image is set.
 */
export function CategoryHeroBanner({ icon: Icon, categorySlug, tag, title, subtitle, description }: CategoryHeroBannerProps) {
  const imageUrl = useCategoryHeroImage(categorySlug);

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
              {/* Large decorative category glyph, not a copy of any real product photo/logo. */}
              <Icon
                className="pointer-events-none absolute -right-6 bottom-0 hidden text-white/10 sm:block"
                size={220}
                aria-hidden="true"
              />
            </>
          )}

          <div className="relative flex max-w-xl flex-col gap-3">
            <span className="w-fit rounded-full bg-brand px-3 py-1 text-xs font-semibold text-white">{tag}</span>
            <h1 className="text-4xl font-extrabold leading-none text-white sm:text-5xl">
              {title}
              <span className="mt-1 block text-lg font-semibold uppercase tracking-wide text-slate-300 sm:text-xl">
                {subtitle}
              </span>
            </h1>
            <p className="text-sm leading-relaxed text-slate-300 sm:text-base">{description}</p>
          </div>
        </div>
      </Container>
    </section>
  );
}
