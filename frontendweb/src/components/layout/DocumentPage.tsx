import type { IconType } from 'react-icons';
import { Link } from 'react-router-dom';
import { FiAlertTriangle, FiChevronDown, FiChevronRight, FiMessageCircle } from 'react-icons/fi';
import { InfoPageLayout } from './InfoPageLayout';
import { useAppDispatch } from '../../app/hooks';
import { connectChat, openChat } from '../../features/chat/chatSlice';

/** A button under a section: either a link to a page on the site, or "open the admin chat". */
export type DocumentAction = { label: string; to: string } | { label: string; chat: true };

export interface DocumentSection {
  /** Anchor for the table of contents, e.g. "payment". */
  id: string;
  title: string;
  paragraphs?: string[];
  /** Numbered steps, shown after the paragraphs. */
  steps?: string[];
  /** Bullet points. */
  items?: string[];
  /** Question/answer pairs, shown as expandable rows. */
  faq?: { question: string; answer: string }[];
  /** Green tip box at the end of the section. */
  tip?: string;
  actions?: DocumentAction[];
}

export interface InfoDocument {
  /** Shown as "ปรับปรุงล่าสุด" when set (ISO date, YYYY-MM-DD). */
  updatedAt?: string;
  intro: string[];
  sections: DocumentSection[];
}

interface DocumentPageProps {
  title: string;
  icon: IconType;
  description: string;
  document: InfoDocument;
  /** Amber note above the text, e.g. that the content is still a draft. Omit to hide it. */
  draftNote?: string;
}

/**
 * Long-form info page: a sticky table of contents on the left (a plain list above the text on
 * mobile) and numbered sections on the right. Used by the legal pages, บริการของเรา and ช่วยเหลือ.
 * TODO(backend): if this text later comes from a CMS, return the same `InfoDocument` shape.
 */
export function DocumentPage({ title, icon, description, document, draftNote }: DocumentPageProps) {
  const updated = document.updatedAt
    ? new Date(document.updatedAt).toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' })
    : null;

  return (
    <InfoPageLayout title={title} icon={icon} description={description}>
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[240px_1fr]">
        <nav aria-label={`หัวข้อใน${title}`} className="rounded-2xl border border-slate-100 bg-white p-4 shadow-card lg:sticky lg:top-24">
          <p className="mb-2 text-xs font-bold text-slate-500">หัวข้อ</p>
          <ol className="flex flex-col gap-0.5">
            {document.sections.map((section, index) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  className="flex gap-2 rounded-lg px-2 py-1.5 text-[13px] leading-snug text-ink transition-colors hover:bg-red-50 hover:text-brand"
                >
                  <span className="w-4 shrink-0 text-slate-400">{index + 1}.</span>
                  {section.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <article className="rounded-2xl border border-slate-100 bg-white p-5 shadow-card sm:p-8">
          {draftNote && (
            <p role="note" className="mb-5 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-800">
              <FiAlertTriangle size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
              {draftNote}
            </p>
          )}

          {updated && <p className="mb-3 text-xs text-slate-400">ปรับปรุงล่าสุด {updated}</p>}
          <div className="flex flex-col gap-2 text-sm leading-relaxed text-slate-600">
            {document.intro.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>

          <div className="mt-6 flex flex-col gap-7">
            {document.sections.map((section, index) => (
              <DocumentSectionView key={section.id} section={section} number={index + 1} />
            ))}
          </div>
        </article>
      </div>
    </InfoPageLayout>
  );
}

function DocumentSectionView({ section, number }: { section: DocumentSection; number: number }) {
  return (
    <section id={section.id} aria-labelledby={`${section.id}-title`} className="scroll-mt-24">
      <h2 id={`${section.id}-title`} className="text-base font-bold text-ink">
        {number}. {section.title}
      </h2>

      {section.paragraphs?.map((paragraph) => (
        <p key={paragraph} className="mt-2 text-sm leading-relaxed text-slate-600">
          {paragraph}
        </p>
      ))}

      {section.steps && (
        <ol className="mt-3 flex flex-col gap-2">
          {section.steps.map((step, index) => (
            <li key={step} className="flex gap-2.5 text-sm leading-relaxed text-slate-600">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-red-50 text-[11px] font-bold text-brand">
                {index + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      )}

      {section.items && (
        <ul className="mt-2 flex flex-col gap-1.5">
          {section.items.map((item) => (
            <li key={item} className="flex gap-2.5 text-sm leading-relaxed text-slate-600">
              <span className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-brand" aria-hidden="true" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      )}

      {section.faq && (
        <div className="mt-3 flex flex-col divide-y divide-slate-100 rounded-xl border border-slate-200">
          {section.faq.map(({ question, answer }) => (
            <details key={question} className="group px-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-3 text-sm font-semibold text-ink marker:hidden hover:text-brand [&::-webkit-details-marker]:hidden">
                {question}
                <FiChevronDown size={17} className="shrink-0 text-slate-400 transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <p className="pb-3.5 text-sm leading-relaxed text-slate-600">{answer}</p>
            </details>
          ))}
        </div>
      )}

      {section.tip && (
        <p className="mt-3 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-[13px] leading-relaxed text-emerald-800">
          <span className="font-semibold">เคล็ดลับ: </span>
          {section.tip}
        </p>
      )}

      {section.actions && (
        <div className="mt-3.5 flex flex-wrap gap-2">
          {section.actions.map((action) => (
            <DocumentActionButton key={action.label} action={action} />
          ))}
        </div>
      )}
    </section>
  );
}

function DocumentActionButton({ action }: { action: DocumentAction }) {
  const dispatch = useAppDispatch();

  if ('chat' in action) {
    return (
      <button
        type="button"
        onClick={() => {
          dispatch(openChat());
          void dispatch(connectChat());
        }}
        className="flex h-9 items-center gap-1.5 rounded-lg bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-dark"
      >
        <FiMessageCircle size={16} aria-hidden="true" />
        {action.label}
      </button>
    );
  }

  return (
    <Link
      to={action.to}
      className="flex h-9 items-center gap-1 rounded-lg border border-slate-200 px-3.5 text-sm font-semibold text-ink transition-colors hover:border-brand hover:text-brand"
    >
      {action.label}
      <FiChevronRight size={16} aria-hidden="true" />
    </Link>
  );
}
