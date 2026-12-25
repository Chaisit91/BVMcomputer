import { apiPost } from '../../api/request';
import type { UpgradeComponentKey, UpgradeSelection, UpgradeSetsResult } from '../../types/upgrade';

export interface UpgradeSetsRequest {
  currentSpec: UpgradeSelection;
  unknownParts: UpgradeComponentKey[];
  budget: string;
  usage: string;
}

// The AI can take over a minute to put several sets together; the backend gives up at 110 s.
const SETS_TIMEOUT_MS = 120_000;

// Answers kept for this visit, so going back and forth between steps doesn't ask the AI again.
const cache = new Map<string, UpgradeSetsResult>();
// Requests on their way, so a second ask (React's dev double-mount, a quick revisit) shares the first.
const inFlight = new Map<string, Promise<UpgradeSetsResult>>();
const keyOf = (request: UpgradeSetsRequest) =>
  JSON.stringify([
    Object.entries(request.currentSpec).map(([k, p]) => [k, p?.productId]).sort(),
    [...request.unknownParts].sort(),
    request.budget,
    request.usage,
  ]);

/** Sets already fetched for this request in this visit, or null — shown again without asking the AI. */
export function cachedUpgradeSets(request: UpgradeSetsRequest): UpgradeSetsResult | null {
  return cache.get(keyOf(request)) ?? null;
}

/** POST /upgrade/sets (Backend-web /api/public/upgrade/sets) — AI upgrade sets for the current PC. */
export async function fetchUpgradeSets(request: UpgradeSetsRequest, { fresh = false } = {}): Promise<UpgradeSetsResult> {
  const key = keyOf(request);
  const hit = cache.get(key);
  if (hit && !fresh) return hit;
  const pending = inFlight.get(key);
  if (pending) return pending;
  const promise = apiPost<UpgradeSetsResult>(
    '/upgrade/sets',
    {
      currentSpec: Object.fromEntries(Object.entries(request.currentSpec).map(([k, p]) => [k, { productId: p?.productId }])),
      unknownParts: request.unknownParts,
      budget: request.budget,
      usage: request.usage,
    },
    { timeout: SETS_TIMEOUT_MS },
  )
    .then((result) => {
      cache.set(key, result);
      return result;
    })
    .finally(() => inFlight.delete(key));
  inFlight.set(key, promise);
  return promise;
}
