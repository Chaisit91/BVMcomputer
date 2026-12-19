import { apiPost } from '../../api/request';
import type { StepId } from '../../types/build';

export interface AdvisorChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

/** Parts the advisor picked for one use, per builder step. An empty list = that step isn't narrowed. */
export interface AdvisorProposal {
  /** What they were picked for, short Thai, e.g. "เล่นเกม 1080p". */
  usage: string;
  picks: Record<StepId, string[]>;
}

export interface AdvisorAnswer {
  reply: string;
  proposal: AdvisorProposal | null;
}

/**
 * POST /build/advisor (Backend-web /api/public/build/advisor) — one turn of the "ปรึกษา AI" chat.
 * The backend reads the shop's stock from the database and asks Claude; `selected` tells it the
 * parts already picked so it can keep the rest compatible with them. Throws on failure: the chat
 * shows the error and lets the customer resend.
 */
export function askBuildAdvisor(
  messages: AdvisorChatMessage[],
  selected: Partial<Record<StepId, string>>,
): Promise<AdvisorAnswer> {
  return apiPost<AdvisorAnswer>('/build/advisor', { messages, selected });
}
