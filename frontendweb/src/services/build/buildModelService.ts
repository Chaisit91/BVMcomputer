import { apiPost, withMockFallback } from '../../api/request';
import type { StepId } from '../../types/build';

export interface BuildModelPart {
  slot: StepId;
  productId: string;
  name: string;
  /** Backend product category, e.g. air_cooler / liquid_cooler for the cooling slot. */
  category: string;
  /** .glb file. */
  url: string;
  /** false when the product has no model of its own and a same-category look-alike stands in. */
  exact: boolean;
  /**
   * This product's colours/finishes, read from its photo (Backend-web modules/model-look), by the
   * model's material name — so a stand-in model takes on the real product's colours. Null when none.
   */
  materials: Record<string, { color?: string; metalness?: number; roughness?: number }> | null;
}

export interface BuildModels {
  parts: BuildModelPart[];
  /** Case / motherboard models used only for their mount points when that part isn't picked. */
  layout: Partial<Record<'case' | 'motherboard', string>>;
}

/**
 * POST /build/models (Backend-web /api/public/build/models) — the 3D model file for each
 * picked part, for the build's 3D view. Mock mode has no models (empty result).
 */
export function getBuildModels(selected: Partial<Record<StepId, string>>): Promise<BuildModels> {
  return withMockFallback<BuildModels>(
    'POST /build/models',
    () => apiPost<BuildModels>('/build/models', { selected }),
    () => ({ parts: [], layout: {} }),
  );
}
