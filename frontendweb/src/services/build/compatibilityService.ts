import { apiPost, withMockFallback } from '../../api/request';
import type { StepId } from '../../types/build';

export type OptionCompatibilityStatus = 'compatible' | 'warning' | 'incompatible' | 'unchecked' | 'unmapped';

export interface OptionCompatibility {
  status: OptionCompatibilityStatus;
  /** Why it is incompatible / unconfirmed, in Thai — absent when compatible. */
  reason?: string;
}

export interface BuildCompatibilityIssue {
  id: string;
  status: 'incompatible' | 'warning';
  title: string;
  detail: string;
  fix?: string;
  components: StepId[];
}

export interface BuildCompatibility {
  source: 'rules';
  build: {
    /** empty = nothing checkable picked yet. */
    status: 'pass' | 'fail' | 'unknown' | 'empty';
    passedCount: number;
    /** Checks the shop has no spec data for, so nobody has confirmed them. */
    skipped?: { title: string; detail: string }[];
    issues: BuildCompatibilityIssue[];
  };
  category: StepId;
  /** Verdict per product ID of `category`, as if it replaced the current pick. */
  options: Record<string, OptionCompatibility>;
}

/** `failed`: the shop's check should have answered but didn't (down, too many requests). Mock mode isn't a failure. */
export interface CompatibilityCheckResult {
  result: BuildCompatibility | null;
  failed: boolean;
}

/**
 * POST /build/compatibility (Backend-web /api/public/build/compatibility) — the compatibility
 * rules' verdict (from the shop's spec data) on the current picks plus one per option in the
 * step being browsed. Never throws: the PC builder shows a failure and offers to try again.
 */
export async function runCompatibilityCheck(
  selected: Partial<Record<StepId, string>>,
  category: StepId,
): Promise<CompatibilityCheckResult> {
  try {
    const result = await withMockFallback<BuildCompatibility | null>(
      'POST /build/compatibility',
      () => apiPost<BuildCompatibility>('/build/compatibility', { selected, category }),
      () => null,
    );
    return { result, failed: false };
  } catch (error) {
    console.warn('[api] PC-builder compatibility check unavailable', error);
    return { result: null, failed: true };
  }
}

/** The verdict, or null whenever it isn't available, for callers that only use it to narrow a list. */
export async function checkBuildCompatibility(
  selected: Partial<Record<StepId, string>>,
  category: StepId,
): Promise<BuildCompatibility | null> {
  return (await runCompatibilityCheck(selected, category)).result;
}
