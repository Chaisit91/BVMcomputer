// Thrown by the Zod checks in src/schemas/* — errorMiddleware maps this to a
// 400 with the readable message, instead of letting a raw Postgres CHECK
// violation (or an unhandled Zod error) surface as an opaque 500.
export class ValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ValidationError'
  }
}

// An AI service the backend depends on (the OpenAI API calls in lib/openai.ts)
// is unavailable. Kept distinct from application errors so callers receive a
// useful 503 (or 429) with a Thai message instead of an internal-server-error.
export class AiServiceError extends Error {
  constructor(
    message: string,
    public readonly statusCode = 503,
  ) {
    super(message)
    this.name = 'AiServiceError'
  }
}
