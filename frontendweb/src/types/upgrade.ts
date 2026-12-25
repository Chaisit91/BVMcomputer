import type { CategoryIconKey } from './index';

/** The 8 part categories the upgrade-advisor flow asks about — a subset of CategoryIconKey. */
export type UpgradeComponentKey = Extract<
  CategoryIconKey,
  'cpu' | 'gpu' | 'motherboard' | 'ram' | 'storage' | 'psu' | 'case' | 'cooling'
>;

/**
 * A product as picked from the spec-search autocomplete. Shape is intentionally
 * flat and backend-friendly — this is what gets sent to the AI/compatibility
 * services once those exist.
 */
export interface UpgradeProduct {
  productId: string;
  name: string;
  brand: string;
  sku: string;
  price: number;
  category: UpgradeComponentKey;
  image?: string;
  specifications: string[];
}

export type CompatibilityStatus = 'compatible' | 'warning' | 'incompatible';

export type UpgradeSelection = Partial<Record<UpgradeComponentKey, UpgradeProduct>>;

/** One compatibility rule evaluated against the final build (current parts + chosen upgrades). */
export interface CompatibilityCheck {
  id: string;
  title: string;
  detail: string;
  status: CompatibilityStatus;
  /** Parts involved, so the UI can point at what to change. */
  components: UpgradeComponentKey[];
  /** How to resolve a warning/problem, when there's a concrete suggestion. */
  fix?: string;
}

export type RecommendationTier = 'primary' | 'sequential' | 'skip';

export interface UpgradeRecommendation {
  category: UpgradeComponentKey;
  tier: RecommendationTier;
  product: UpgradeProduct;
  /** Short tag shown on the card, e.g. "แนะนำที่สุด", "คุ้มค่า". */
  label: string;
  reasons: string[];
}

export interface UpgradeAnalysisRequest {
  currentSpec: UpgradeSelection;
  upgrades: UpgradeSelection;
  unknownParts: UpgradeComponentKey[];
  budget: string;
  usage: string;
}

export interface UpgradeAnalysisResult {
  /** 'mock' = computed in the browser from catalog data because the AI backend isn't connected. */
  /** rules = checked by Backend-web against the shop's spec data; mock = in-browser estimate. */
  /** ai = picked by the AI and verified by Backend-web; rules = Backend-web's rule-based picks. */
  source: 'ai' | 'rules' | 'mock';
  /** The budget the backend held the primary picks to, in baht (null = none given). */
  budget?: number | null;
  score: number;
  maxScore: number;
  checks: CompatibilityCheck[];
  insight: string;
  recommendations: UpgradeRecommendation[];
  analyzedAt: string;
}

/** One ready-made upgrade set from the AI (POST /upgrade/sets), offered as a choice in step 2. */
export interface UpgradeSet {
  id: string;
  name: string;
  summary: string;
  /** Sum of the set's parts, in baht. */
  total: number;
  items: { category: UpgradeComponentKey; product: UpgradeProduct; reason: string }[];
}

export interface UpgradeSetsResult {
  sets: UpgradeSet[];
  budget: number | null;
}
