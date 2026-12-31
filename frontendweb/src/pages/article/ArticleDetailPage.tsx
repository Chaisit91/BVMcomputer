import { safeHtml } from '../../utils/safeHtml';
import { useEffect, useState } from 'react';
import { useContentTitle } from '../../hooks/usePageTitle';
import { Link, useParams } from 'react-router-dom';
import { FaFacebookF, FaTwitter } from 'react-icons/fa';
import { FiCalendar, FiChevronRight, FiEye, FiFileText, FiLink2 } from 'react-icons/fi';
import { getArticleDetail, getArticles, recordArticleView } from '../../api/articleApi';
import { Container } from '../../components/ui/Container';
import type { Article, ArticleDetail } from '../../data/content/articles';

type LoadStatus = 'loading' | 'error' | 'not_found' | 'success';

// Tailwind's arbitrary-variant selectors give the admin-authored HTML body readable
// typography without pulling in @tailwindcss/typography for one page.
// Admins can use: h2, h3, p, ul/ol/li, strong, a, img, table (wrap it in <div class="table-wrap"> so it
// scrolls sideways on phones), <div class="tip"> (green tip box) and <div class="warn"> (amber warning box).
const contentClass = [
  '[&_h2]:mb-3 [&_h2]:mt-8 [&_h2]:border-l-4 [&_h2]:border-brand [&_h2]:pl-3 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:leading-snug [&_h2]:text-ink',
  '[&_h3]:mb-1.5 [&_h3]:mt-5 [&_h3]:text-base [&_h3]:font-semibold [&_h3]:text-ink',
  '[&_p]:mb-4 [&_p]:text-sm [&_p]:leading-relaxed [&_p]:text-slate-600',
  '[&_strong]:font-semibold [&_strong]:text-ink',
  '[&_ul]:mb-4 [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5',
  '[&_ol]:mb-4 [&_ol]:list-decimal [&_ol]:space-y-1.5 [&_ol]:pl-5',
  '[&_li]:pl-1 [&_li]:text-sm [&_li]:leading-relaxed [&_li]:text-slate-600 [&_li]:marker:font-semibold [&_li]:marker:text-brand',
  '[&_img]:my-5 [&_img]:w-full [&_img]:rounded-xl',
  '[&_a]:font-medium [&_a]:text-brand [&_a]:hover:underline',
  // Tables: rounded frame from the wrapper, light header, zebra rows; scroll sideways on narrow screens.
  '[&_.table-wrap]:my-5 [&_.table-wrap]:overflow-x-auto [&_.table-wrap]:rounded-xl [&_.table-wrap]:border [&_.table-wrap]:border-slate-200',
  '[&_table]:w-full [&_table]:border-collapse [&_table]:text-sm [&_.table-wrap_table]:min-w-[560px]',
  '[&_th]:whitespace-nowrap [&_th]:bg-slate-50 [&_th]:px-3.5 [&_th]:py-2.5 [&_th]:text-left [&_th]:font-semibold [&_th]:text-ink',
  '[&_td]:border-t [&_td]:border-slate-100 [&_td]:px-3.5 [&_td]:py-2.5 [&_td]:align-top [&_td]:leading-relaxed [&_td]:text-slate-600',
  '[&_tbody_tr:nth-child(even)]:bg-slate-50/50',
  // admin-web's editor wraps cell and list-item text in <p> — no paragraph gap inside them.
  '[&_td_p]:mb-0 [&_th_p]:mb-0 [&_li_p]:mb-0',
  // Callout boxes.
  '[&_.tip]:my-5 [&_.tip]:rounded-xl [&_.tip]:border [&_.tip]:border-emerald-200 [&_.tip]:bg-emerald-50 [&_.tip]:px-4 [&_.tip]:py-3 [&_.tip]:text-sm [&_.tip]:leading-relaxed [&_.tip]:text-emerald-800',
  '[&_.tip_strong]:text-emerald-900',
  '[&_.warn]:my-5 [&_.warn]:rounded-xl [&_.warn]:border [&_.warn]:border-amber-200 [&_.warn]:bg-amber-50 [&_.warn]:px-4 [&_.warn]:py-3 [&_.warn]:text-sm [&_.warn]:leading-relaxed [&_.warn]:text-amber-800',
  '[&_.warn_strong]:text-amber-900',
].join(' ');

export function ArticleDetailPage() {
  const { slug = '' } = useParams();
  const [status, setStatus] = useState<LoadStatus>('loading');
  const [article, setArticle] = useState<ArticleDetail | null>(null);
  const [recentPosts, setRecentPosts] = useState<Article[]>([]);
  useContentTitle(article?.title);

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');

    getArticleDetail(slug)
      .then((result) => {
        if (cancelled) return;
        if (!result) {
          setStatus('not_found');
          return;
        }
        setArticle(result);
        setStatus('success');
        recordArticleView(slug);
      })
      .catch(() => {
        if (!cancelled) setStatus('error');
      });

    getArticles()
      .then((result) => {
        if (!cancelled) setRecentPosts(result.filter((item) => item.slug !== slug).slice(0, 5));
      })
      .catch(() => {
        /* sidebar is a nice-to-have — a failed fetch here shouldn't block the article itself */
      });

    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (status === 'loading') {
    return <p className="py-16 text-center text-sm text-slate-400">กำลังโหลดบทความ...</p>;
  }

  if (status === 'not_found') {
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-center text-sm text-slate-400">
        <p>ไม่พบบทความที่ต้องการ</p>
        <Link to="/articles" className="font-semibold text-brand hover:text-brand-dark">
          กลับไปหน้าบทความ
        </Link>
      </div>
    );
  }

  if (status === 'error' || !article) {
    return <p className="py-16 text-center text-sm text-rose-500">โหลดบทความไม่สำเร็จ กรุณาลองใหม่อีกครั้ง</p>;
  }

  return (
    <section className="bg-slate-50 pb-16 pt-6">
      <Container>
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
          <div className="min-w-0 flex-1">
            <div className="relative overflow-hidden rounded-xl bg-slate-800">
              {article.imageUrl ? (
                <img src={article.imageUrl} alt={article.title} className="aspect-[16/9] w-full object-cover" />
              ) : (
                <div className="flex aspect-[16/9] w-full items-center justify-center bg-slate-200">
                  <FiFileText size={56} className="text-slate-400" aria-hidden="true" />
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-5 pt-14">
                <h2 className="line-clamp-2 text-lg font-bold leading-snug text-white sm:text-xl">{article.title}</h2>
                <div className="mt-2 flex items-center gap-3 text-xs text-slate-200">
                  <span>{article.date}</span>
                  <span className="flex items-center gap-1">
                    <FiEye size={13} aria-hidden="true" />
                    {article.views.toLocaleString()}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                aria-label="คัดลอกลิงก์"
                onClick={() => void navigator.clipboard?.writeText(window.location.href)}
                className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-500 transition-colors hover:border-brand hover:text-brand"
              >
                <FiLink2 size={14} aria-hidden="true" />
              </button>
              <a
                href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(window.location.href)}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="แชร์ไป Facebook"
                className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-500 transition-colors hover:border-brand hover:text-brand"
              >
                <FaFacebookF size={13} aria-hidden="true" />
              </a>
              <a
                href={`https://twitter.com/intent/tweet?url=${encodeURIComponent(window.location.href)}&text=${encodeURIComponent(article.title)}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="แชร์ไป Twitter"
                className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-500 transition-colors hover:border-brand hover:text-brand"
              >
                <FaTwitter size={13} aria-hidden="true" />
              </a>
            </div>

            <h1 className="mt-6 text-xl font-bold leading-snug text-ink sm:text-2xl">{article.title}</h1>
            <div className={`mt-2 ${contentClass}`} dangerouslySetInnerHTML={{ __html: safeHtml(article.content) }} />
          </div>

          {recentPosts.length > 0 && (
            <aside className="w-full shrink-0 lg:sticky lg:top-24 lg:w-[340px]">
              <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-card">
                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                  <h2 className="flex items-center gap-2.5 text-base font-bold text-ink">
                    <span className="h-5 w-1.5 rounded-full bg-brand" aria-hidden="true" />
                    บทความล่าสุด
                  </h2>
                  <Link to="/articles" className="flex items-center gap-0.5 text-xs font-semibold text-brand hover:text-brand-dark">
                    ดูทั้งหมด
                    <FiChevronRight size={14} aria-hidden="true" />
                  </Link>
                </div>
                <ul className="flex flex-col p-2">
                  {recentPosts.map((post) => (
                    <li key={post.id}>
                      <Link
                        to={`/articles/${post.slug}`}
                        className="group flex gap-3.5 rounded-xl p-3 transition-colors hover:bg-slate-50"
                      >
                        <div className="flex h-[76px] w-[104px] shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-red-50 to-slate-100">
                          {post.imageUrl ? (
                            <img
                              src={post.imageUrl}
                              alt={post.title}
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                          ) : (
                            <FiFileText size={26} className="text-brand/40" aria-hidden="true" />
                          )}
                        </div>
                        <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
                          <p className="line-clamp-2 text-sm font-semibold leading-snug text-ink transition-colors group-hover:text-brand">
                            {post.title}
                          </p>
                          <p className="mt-1.5 flex items-center gap-3 text-xs text-slate-400">
                            <span className="flex items-center gap-1">
                              <FiCalendar size={12} aria-hidden="true" />
                              {post.date}
                            </span>
                            <span className="flex items-center gap-1">
                              <FiEye size={12} aria-hidden="true" />
                              {post.views.toLocaleString('th-TH')}
                            </span>
                          </p>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </aside>
          )}
        </div>
      </Container>
    </section>
  );
}
