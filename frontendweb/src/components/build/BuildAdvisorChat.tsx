import { useEffect, useRef, useState, type FormEvent } from 'react';
import { BsRobot, BsStars, BsXLg } from 'react-icons/bs';
import { FiSend } from 'react-icons/fi';
import { getErrorMessage } from '../../api/apiError';
import { useRequireLogin } from '../../hooks/useRequireLogin';
import {
  askBuildAdvisor,
  type AdvisorChatMessage,
  type AdvisorProposal,
} from '../../services/build/advisorService';
import type { StepId } from '../../types/build';
import { cn } from '../../lib/cn';

interface ChatEntry extends AdvisorChatMessage {
  /** Parts the advisor picked with this reply, waiting for the customer's yes/no. */
  proposal?: AdvisorProposal;
  decision?: 'applied' | 'dismissed';
}

const GREETING = 'สวัสดีครับ อยากได้คอมไปใช้ทำอะไรครับ? เช่น เล่นเกม ทำงานเอกสาร ตัดต่อวิดีโอ บอกงบประมาณคร่าว ๆ มาด้วยได้เลย';
const SUGGESTIONS = ['อยากได้คอมเล่นเกม งบ 30,000', 'คอมทำงานเอกสารทั่วไป', 'ตัดต่อวิดีโอ 4K'];

const countPicks = (proposal: AdvisorProposal) => {
  const steps = (Object.keys(proposal.picks) as StepId[]).filter((step) => proposal.picks[step].length > 0);
  return { steps: steps.length, products: steps.reduce((sum, step) => sum + proposal.picks[step].length, 0) };
};

interface BuildAdvisorChatProps {
  /** The parts picked so far, by step — sent with every message. */
  selected: Partial<Record<StepId, string>>;
  /** The customer said yes: show only these parts in the builder. */
  onApply: (proposal: AdvisorProposal) => void;
}

/**
 * "ปรึกษา AI" — a chat on the PC builder page (Backend-web /api/public/build/advisor). The advisor
 * asks what the PC is for, then proposes the suitable parts of the shop's stock. The parts are not
 * listed in the chat: the customer confirms, and the builder's product grid shows only them.
 */
export function BuildAdvisorChat({ selected, onApply }: BuildAdvisorChatProps) {
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<ChatEntry[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const requireLogin = useRequireLogin();

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [entries, sending, error]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const send = async (history: ChatEntry[]) => {
    setSending(true);
    setError(null);
    try {
      const answer = await askBuildAdvisor(
        history.map(({ role, content }) => ({ role, content })),
        selected,
      );
      setEntries([...history, { role: 'assistant', content: answer.reply, proposal: answer.proposal ?? undefined }]);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  const submit = (text: string) => {
    const content = text.trim();
    // The AI is for members: the login dialog opens and what was typed stays in the box.
    if (!content || sending || !requireLogin()) return;
    // An unanswered proposal is passed over once the customer writes something else.
    const history: ChatEntry[] = [
      ...entries.map((e) => (e.proposal && !e.decision ? { ...e, decision: 'dismissed' as const } : e)),
      { role: 'user', content },
    ];
    setEntries(history);
    setDraft('');
    void send(history);
  };

  const decide = (index: number, decision: 'applied' | 'dismissed') => {
    const entry = entries[index];
    if (!entry?.proposal) return;
    if (decision === 'applied') onApply(entry.proposal);
    setEntries(entries.map((e, i) => (i === index ? { ...e, decision } : e)));
  };

  const onFormSubmit = (event: FormEvent) => {
    event.preventDefault();
    submit(draft);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => (open || requireLogin()) && setOpen((v) => !v)}
        aria-expanded={open}
        className="inline-flex h-11 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-dark focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/30"
      >
        <BsStars size={16} aria-hidden="true" />
        ปรึกษา AI
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="ปรึกษา AI จัดสเปคคอม"
          className="fixed inset-x-3 bottom-3 z-50 flex h-[min(600px,80dvh)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-[400px]"
        >
          <div className="flex items-center gap-3 border-b border-slate-100 blueprint px-4 py-3 text-white">
            <BsRobot size={22} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold leading-tight">ปรึกษา AI จัดสเปคคอม</p>
              <p className="text-xs text-white/80">คัดชิ้นส่วนจากสินค้าในร้านให้เหมาะกับงานของคุณ</p>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="ปิดแชท" className="rounded-lg p-1.5 hover:bg-white/15">
              <BsXLg size={16} />
            </button>
          </div>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto bg-slate-50 px-4 py-4">
            <Bubble role="assistant" content={GREETING} />
            {entries.length === 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => submit(s)}
                    className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600 transition hover:border-brand hover:text-brand"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}

            {entries.map((entry, index) => (
              <div key={index} className="space-y-2">
                <Bubble role={entry.role} content={entry.content} />
                {entry.proposal && <ProposalCard entry={entry} onDecide={(d) => decide(index, d)} />}
              </div>
            ))}

            {sending && (
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <span className="inline-flex gap-1">
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400 [animation-delay:-0.3s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400 [animation-delay:-0.15s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400" />
                </span>
                AI กำลังดูสินค้าในร้าน...
              </div>
            )}

            {error && !sending && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}{' '}
                {entries.at(-1)?.role === 'user' && (
                  <button type="button" onClick={() => void send(entries)} className="font-semibold underline">
                    ลองใหม่
                  </button>
                )}
              </div>
            )}
          </div>

          <form onSubmit={onFormSubmit} className="flex items-end gap-2 border-t border-slate-100 bg-white p-3">
            <textarea
              ref={inputRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  submit(draft);
                }
              }}
              rows={1}
              maxLength={2000}
              placeholder="พิมพ์ข้อความ..."
              aria-label="ข้อความถึง AI"
              className="max-h-28 min-h-[42px] flex-1 resize-none rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-brand"
            />
            <button
              type="submit"
              disabled={!draft.trim() || sending}
              aria-label="ส่งข้อความ"
              className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl bg-brand text-white transition hover:bg-brand-dark disabled:opacity-40"
            >
              <FiSend size={17} />
            </button>
          </form>
        </div>
      )}
    </>
  );
}

function Bubble({ role, content }: AdvisorChatMessage) {
  return (
    <div className={cn('flex', role === 'user' ? 'justify-end' : 'justify-start')}>
      <p
        className={cn(
          'max-w-[85%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed',
          role === 'user' ? 'rounded-br-md bg-brand text-white' : 'rounded-bl-md border border-slate-200 bg-white text-ink',
        )}
      >
        {content}
      </p>
    </div>
  );
}

function ProposalCard({ entry, onDecide }: { entry: ChatEntry; onDecide: (decision: 'applied' | 'dismissed') => void }) {
  const proposal = entry.proposal!;
  const { steps, products } = countPicks(proposal);
  return (
    <div className="ml-0 max-w-[85%] rounded-2xl border border-brand/30 bg-white p-3 text-sm shadow-sm">
      <p className="font-semibold text-ink">คัดชิ้นส่วนสำหรับ: {proposal.usage}</p>
      {proposal.budget ? (
        <p className="mt-0.5 text-xs text-slate-500">งบทั้งเครื่องไม่เกิน {proposal.budget.toLocaleString('th-TH')} บาท</p>
      ) : null}
      <p className="mt-0.5 text-xs text-slate-500">
        {products} รุ่น ใน {steps} หมวด · แสดงในหน้าจัดสเปค ไม่แสดงในแชท
      </p>
      {entry.decision === 'applied' ? (
        <p className="mt-2 text-xs font-semibold text-emerald-600">แสดงในหน้าจัดสเปคแล้ว</p>
      ) : entry.decision === 'dismissed' ? (
        <p className="mt-2 text-xs text-slate-400">ไม่ได้ใช้รายการนี้</p>
      ) : (
        <div className="mt-2.5 flex gap-2">
          <button
            type="button"
            onClick={() => onDecide('applied')}
            className="rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-dark"
          >
            แสดงในหน้าจัดสเปค
          </button>
          <button
            type="button"
            onClick={() => onDecide('dismissed')}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-50"
          >
            ยังไม่ต้อง
          </button>
        </div>
      )}
    </div>
  );
}
