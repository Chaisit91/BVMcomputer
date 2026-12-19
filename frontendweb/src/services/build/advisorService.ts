import { apiPost } from '../../api/request';
import type { StepId } from '../../types/build';

// One AI reply takes ~20 s, longer when it picks parts — far past the default
// API timeout. Kept above the backend's own limit (advisor.service.ts) so the
// customer sees its Thai error instead of a bare timeout.
const ADVISOR_TIMEOUT_MS = 90_000;

export interface AdvisorChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

/**
 * Parts the advisor picked for one use, per builder step: every step not in `skip` has at least
 * one, all in stock and within `budget` (the backend enforces both).
 */
export interface AdvisorProposal {
  /** What they were picked for, short Thai, e.g. "เล่นเกม 1080p". */
  usage: string;
  /** The customer's budget for the whole machine, baht; null when they gave none. */
  budget: number | null;
  /** Optional steps this use doesn't need: gpu (the CPU's graphics will do), cooling (the CPU's own cooler). */
  skip: StepId[];
  picks: Record<StepId, string[]>;
}

export interface AdvisorAnswer {
  reply: string;
  proposal: AdvisorProposal | null;
}

/**
 * POST /build/advisor (Backend-web /api/public/build/advisor) — one turn of the "ปรึกษา AI" chat.
 * The backend reads the shop's stock from the database and asks the AI (ChatGPT); `selected` tells it the
 * parts already picked so it can keep the rest compatible with them. Throws on failure: the chat
 * shows the error and lets the customer resend.
 */
export function askBuildAdvisor(
  messages: AdvisorChatMessage[],
  selected: Partial<Record<StepId, string>>,
): Promise<AdvisorAnswer> {
  return apiPost<AdvisorAnswer>('/build/advisor', { messages, selected }, { timeout: ADVISOR_TIMEOUT_MS });
}
