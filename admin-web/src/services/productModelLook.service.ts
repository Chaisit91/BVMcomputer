import { api } from '../lib/api'

// A product's 3D model colours read from its photo by AI (Backend-web modules/model-look).

export interface ModelLookMaterial {
  color?: string
  metalness?: number
  roughness?: number
}

export interface ModelLook {
  modelUrl: string
  imageUrl: string
  palette: { hex: string; share: number }[]
  materials: Record<string, ModelLookMaterial>
  summary: string
  generatedAt: string
}

export interface ModelLookState {
  look: ModelLook | null
  model: { url: string; exact: boolean } | null
  imageUrl: string | null
  /** Made for an older model file: generate again. */
  stale: boolean
}

// One AI call with the photo — far longer than the default timeout. Above the backend's own limit
// (model-look.service.ts, 110 s) so its Thai error arrives instead of a bare timeout.
const GENERATE_TIMEOUT_MS = 130_000

export function getModelLook(productId: string) {
  return api.get<ModelLookState>(`/products/${productId}/model-look`).then((res) => res.data)
}

export function generateModelLook(productId: string) {
  return api
    .post<ModelLookState>(`/products/${productId}/model-look`, undefined, { timeout: GENERATE_TIMEOUT_MS })
    .then((res) => res.data)
}

export function clearModelLook(productId: string) {
  return api.delete<ModelLookState>(`/products/${productId}/model-look`).then((res) => res.data)
}
