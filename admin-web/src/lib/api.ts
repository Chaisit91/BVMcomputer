import axios, { type InternalAxiosRequestConfig } from 'axios'

interface RetryableConfig extends InternalAxiosRequestConfig {
  _retry?: boolean
  _attempts?: number
}

export const api = axios.create({
  baseURL: import.meta.env.DEV ? '/api' : (import.meta.env.VITE_API_URL || '/api'),
  timeout: 15000,
  withCredentials: true,
})

/** For detail pages: 404 means "not found"; any other failure stays an error. */
export function nullIfNotFound(error: unknown): null {
  if (axios.isAxiosError(error) && error.response?.status === 404) return null
  throw error
}

let refreshPromise: Promise<unknown> | null = null

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config as RetryableConfig | undefined
    // A failing refresh call must reject immediately — retrying it would await
    // refreshPromise from inside the very call that promise is waiting on (deadlock).
    const isRefreshCall = config?.url?.includes('/auth/refresh')

    // The server restarting or a dropped connection: try reading again after 1 s, then 3 s, before showing an error.
    const unreachable = !error.response || error.response.status >= 500
    if (config && config.method === 'get' && unreachable && (config._attempts ?? 0) < 2 && !axios.isCancel(error)) {
      config._attempts = (config._attempts ?? 0) + 1
      await new Promise((done) => setTimeout(done, config._attempts === 1 ? 1000 : 3000))
      return api(config)
    }
    if (error.response?.status !== 401 || !config || config._retry || isRefreshCall) {
      return Promise.reject(error)
    }
    config._retry = true

    // ponytail: single in-flight refresh shared by all callers, avoids a refresh-storm on concurrent 401s
    refreshPromise ??= api.post('/auth/refresh').finally(() => {
      refreshPromise = null
    })

    try {
      await refreshPromise
      return api(config)
    } catch {
      return Promise.reject(error)
    }
  },
)

// Ids in page addresses go into API paths. A crafted link such as /gpu/..%2F..%2Fadmins%2Fx/edit must not turn
// this page's Save or Delete into one on something else, so a path that climbs or carries its own query is refused.
api.interceptors.request.use((config) => {
  if (/(^|[\/\\])(\.|%2e){1,2}([\/\\?#]|$)|[?#]|%2f|%5c/i.test(config.url ?? '')) return Promise.reject(new Error('ที่อยู่ของรายการไม่ถูกต้อง'))
  return config
})
