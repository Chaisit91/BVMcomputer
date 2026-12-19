import OpenAI from 'openai'
import { AiServiceError } from './errors'

// The OpenAI (ChatGPT) API client shared by the AI features: the PC builder's
// "ปรึกษา AI" chat (modules/build-advisor) and the 3D model colours read from
// product photos (modules/model-look).
//
// Credentials: OPENAI_API_KEY in Backend-web/.env. Without it those features
// answer 503 and everything else works as before.
// Another OpenAI-compatible endpoint (a gateway/proxy): set OPENAI_BASE_URL — the
// SDK reads it — and OPENAI_MODEL to choose the model. The model must read images
// for model-look.

export const AI_MODEL = process.env.OPENAI_MODEL?.trim() || 'gpt-5.5'

let client: OpenAI | undefined

export function openai(): OpenAI {
  if (!process.env.OPENAI_API_KEY) {
    throw new AiServiceError('ระบบ AI ยังไม่พร้อมใช้งาน')
  }
  // No automatic retries: each caller sets its own time limit, and a retry would run past it.
  client ??= new OpenAI({ maxRetries: 0 })
  return client
}

/** Turns an OpenAI SDK failure into an AiServiceError with a Thai message; rethrows anything else. */
export function toAiServiceError(error: unknown, tag: string): never {
  if (error instanceof OpenAI.AuthenticationError) {
    console.error(`[${tag}] OPENAI_API_KEY was rejected`)
    throw new AiServiceError('ระบบ AI ยังไม่พร้อมใช้งาน')
  }
  if (error instanceof OpenAI.APIConnectionTimeoutError) {
    console.error(`[${tag}] OpenAI API timed out`)
    throw new AiServiceError('ระบบ AI ตอบช้าเกินไป กรุณาลองใหม่อีกครั้ง')
  }
  if (error instanceof OpenAI.RateLimitError) {
    throw new AiServiceError('มีผู้ใช้ระบบ AI จำนวนมาก กรุณาลองใหม่อีกครั้ง', 429)
  }
  if (error instanceof OpenAI.APIError) {
    console.error(`[${tag}] OpenAI API error ${error.status}:`, error.message)
    throw new AiServiceError('ระบบ AI ขัดข้องชั่วคราว กรุณาลองใหม่อีกครั้ง')
  }
  throw error
}
