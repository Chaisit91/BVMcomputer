import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { FaFacebookF, FaTwitter } from 'react-icons/fa';
import { FiEye, FiFileText, FiLink2 } from 'react-icons/fi';
import { getArticleDetail, getArticles } from '../api/articleApi';
import { Container } from '../components/ui/Container';
import type { Article, ArticleDetail } from '../data/articles';

type LoadStatus = 'loading' | 'error' | 'not_found' | 'success';

// Tailwind's arbitrary-variant selectors give the admin-authored HTML body readable
// typography without pulling in @tailwindcss/typography for one page.
const contentClass =
  '[&_h2]:mt-7 [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-ink ' +
  '[&_p]:mb-4 [&_p]:text-sm [&_p]:leading-relaxed [&_p]:text-slate-600 ' +
  '[&_img]:my-5 [&_img]:w-full [&_img]:rounded-xl ' +
  '[&_a]:font-medium [&_a]:text-brand [&_a]:hover:underline ' +
  '[&_table]:w-full [&_table]:border-collapse [&_table]:text-sm ' +
  '[&_th]:border [&_th]:border-slate-200 [&_th]:bg-slate-50 [&_th]:p-2 [&_th]:text-left ' +
  '[&_td]:border [&_td]:border-slate-200 [&_td]:p-2';

export function ArticleDetailPage() {
  const { slug = '' } = useParams();
  const [status, setStatus] = useState<LoadStatus>('loading');
  const [article, setArticle] = useState<ArticleDetail | null>(null);
  const [recentPosts, setRecentPosts] = useState<Article[]>([]);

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
                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-500 transition-colors hover:border-brand hover:text-brand"
              >
                <FiLink2 size={14} aria-hidden="true" />
              </button>
              <a
                href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(window.location.href)}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="แชร์ไป Facebook"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-500 transition-colors hover:border-brand hover:text-brand"
              >
                <FaFacebookF size={13} aria-hidden="true" />
              </a>
              <a
                href={`https://twitter.com/intent/tweet?url=${encodeURIComponent(window.location.href)}&text=${encodeURIComponent(article.title)}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="แชร์ไป Twitter"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-500 transition-colors hover:border-brand hover:text-brand"
              >
                <FaTwitter size={13} aria-hidden="true" />
              </a>
            </div>

            <h1 className="mt-6 text-xl font-bold leading-snug text-ink sm:text-2xl">{article.title}</h1>
            <div className={`mt-2 ${contentClass}`} dangerouslySetInnerHTML={{ __html: article.content }} />
          </div>

          {recentPosts.length > 0 && (
            <aside className="w-full shrink-0 lg:sticky lg:top-4 lg:w-72">
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-ink">
                  <FiFileText className="text-brand" aria-hidden="true" />
                  บทความล่าสุด
                </h2>
                <ul className="flex flex-col gap-3">
                  {recentPosts.map((post) => (
                    <li key={post.id}>
                      <Link to={`/articles/${post.slug}`} className="flex gap-2.5 group">
                        <div className="flex h-14 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-100">
                          {post.imageUrl ? (
                            <img src={post.imageUrl} alt={post.title} className="h-full w-full object-cover" />
                          ) : (
                            <FiFileText size={20} className="text-slate-300" aria-hidden="true" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="line-clamp-2 text-xs font-semibold leading-snug text-ink group-hover:text-brand">
                            {post.title}
                          </p>
                          <p className="mt-1 text-[11px] text-slate-400">{post.date}</p>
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
