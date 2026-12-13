import { AiServiceError } from '../../lib/errors'

// Client for the PC-builder compatibility service (scripts/pc_builder/server.py,
// API documented in docs/pc-builder-api_TH.md). It listens on loopback only and
// has no auth of its own, so only Backend-web calls it — never the browser.
const DEFAULT_AI_SERVICE_URL = 'http://127.0.0.1:8765'
const REQUEST_TIMEOUT_MS = 15_000

export const AI_CATEGORIES = ['cpu', 'motherboard', 'gpu', 'ram', 'cpu_cooler', 'case', 'psu', 'ssd', 'hdd'] as const
export type AiCategory = (typeof AI_CATEGORIES)[number]
export type AiPurpose = 'gaming' | 'editing' | 'render' | 'general'

export interface AiCheck {
  code: string
  status: 'pass' | 'fail' | 'unknown' | 'advisory'
  part_ids: string[]
  detail?: string
  basis?: string
  comparison?: { required?: unknown; available?: unknown }
  observed_values?: unknown[]
  estimate?: Record<string, number>
  assessment_state?: string
  reason?: string
}

export interface AiTier { level: 'low' | 'mid' | 'high'; [key: string]: unknown }

export interface AiEvaluation {
  api_version: string
  selection: {
    status: string
    checks: AiCheck[]
    power?: Record<string, unknown>
    missing_categories: string[]
    assessment: {
      complete: boolean
      status: 'pass' | 'fail' | 'unknown'
      applicable_checks: AiCheck[]
      deferred_checks: AiCheck[]
      missing_categories: string[]
      note: string
    }
  }
  performance: {
    purpose: AiPurpose
    tiers: Partial<Record<'cpu' | 'gpu', AiTier>>
    bottleneck: { category: 'cpu' | 'gpu'; part_id: string; levels: Record<string, string> } | null
    basis?: unknown
  }
}

export interface AiPart {
  part_id: string
  name: string
  category: AiCategory
  brand?: string | null
  specs?: { key: string; label: string; value: unknown }[]
  release_year?: number | null
}

function baseUrl() {
  return (process.env.AI_SERVICE_URL || DEFAULT_AI_SERVICE_URL).replace(/\/+$/, '')
}

function tokenHeaders(): Record<string, string> {
  // Only for a remote deployment behind an authenticating reverse proxy.
  const token = process.env.AI_SERVICE_TOKEN?.trim()
  return token ? { Authorization: `Bearer ${token}` } : {}
}

async function request<T>(path: string, body?: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${baseUrl()}${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        Accept: 'application/json',
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...tokenHeaders(),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
  } catch {
    throw new AiServiceError('AI compatibility service is unavailable')
  }

  const data = await response.json().catch(() => null) as { error?: unknown; detail?: unknown } | null
  if (!response.ok) {
    const detail = typeof data?.detail === 'string' ? data.detail : typeof data?.error === 'string' ? data.error : ''
    // The service's 400 means Backend-web sent something it rejects (a stale
    // aiCatalogId, say) — still a service-side problem from the caller's view.
    throw new AiServiceError(detail ? `AI service: ${detail}` : 'AI compatibility service failed',
      response.status === 400 ? 502 : 503)
  }
  return data as T
}

export const aiService = {
  health: () => request<Record<string, unknown>>('/health'),
  parts: (query: { category: AiCategory; q?: string; limit?: number; offset?: number }) => {
    const params = new URLSearchParams({ category: query.category })
    if (query.q) params.set('q', query.q)
    if (query.limit !== undefined) params.set('limit', String(query.limit))
    if (query.offset !== undefined) params.set('offset', String(query.offset))
    return request<{ total: number; offset: number; parts: AiPart[] }>(`/v1/parts?${params.toString()}`)
  },
  resolve: (selectedIds: string[]) =>
    request<{ parts: { part_id: string; name: string; category: AiCategory }[]; removed_ids: string[] }>(
      '/v1/resolve', { selected_ids: selectedIds }),
  evaluate: (selectedIds: string[], purpose: AiPurpose) =>
    request<AiEvaluation>('/v1/evaluate', { selected_ids: selectedIds, purpose }),
  /** Verdict per candidate added to selected_ids (caller drops the part being replaced). Max 300 IDs. */
  checkCandidates: (selectedIds: string[], candidateIds: string[]) =>
    request<{ results: { part_id: string; status: 'pass' | 'fail' | 'unknown' | 'unchecked'; checks: AiCheck[] }[] }>(
      '/v1/check-candidates', { selected_ids: selectedIds, candidate_ids: candidateIds }),
}
