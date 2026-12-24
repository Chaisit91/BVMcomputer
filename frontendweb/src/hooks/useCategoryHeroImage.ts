import { useEffect, useState } from 'react';
import { getCategoryHeroImage } from '../api/categoryHeroApi';

/** Fetches the admin-uploaded header image for this page's slug, if any — see categoryHeroApi.ts. */
export function useCategoryHeroImage(categorySlug: string): string | undefined {
  const [imageUrl, setImageUrl] = useState<string | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    getCategoryHeroImage(categorySlug).then((url) => {
      if (!cancelled) setImageUrl(url);
    });
    return () => {
      cancelled = true;
    };
  }, [categorySlug]);

  return imageUrl;
}
