import { apiPost, withMockFallback } from '../../api/request';
import { toApiError } from '../../api/apiError';
import { API_MODE } from '../../api/config';
import { mockAnalyzeUpgrade } from './mockUpgradeAnalysis';
import type { UpgradeAnalysisRequest, UpgradeAnalysisResult } from '../../types/upgrade';

/**
 * POST /upgrade/analyze (Backend-web /api/public/upgrade/analyze) — one call covers compatibility
 * checks, score, insight and recommendations for the build (current spec + chosen upgrades). The
 * backend checks the build with its compatibility rules (shop spec data) and answers `source: 'rules'`.
 *
 * Falls back to the in-browser rule-based estimate (`source: 'mock'`, shown as "Demo") when the
 * backend can't be reached (API_MODE auto/mock, via withMockFallback) or when the backend is up but
 * its AI service isn't (HTTP 503). Other errors — 400, 429 — are shown to the user as-is.
 */
export async function analyzeUpgrade(request: UpgradeAnalysisRequest): Promise<UpgradeAnalysisResult> {
  try {
    return await withMockFallback(
      'POST /upgrade/analyze',
      // The AI can take a while; the backend gives up at 75 s and falls back to rule-based picks.
      () => apiPost<UpgradeAnalysisResult>('/upgrade/analyze', request, { timeout: 90_000 }),
      () => mockAnalyzeUpgrade(request),
    );
  } catch (error) {
    if (API_MODE !== 'mock' && toApiError(error).status === 503) {
      console.warn('[api] AI compatibility service unavailable — using the in-browser estimate');
      return mockAnalyzeUpgrade(request);
    }
    throw error;
  }
}
