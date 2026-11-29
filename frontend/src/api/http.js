import { API_BASE, isNative } from '../platform'
import { cachePolicy, clearAfterWrite, readCache, writeCache } from '../services/dataCache'
import { markLive, markSavedCopy } from '../services/offlineState'

export class ApiError extends Error {
  constructor(status, problem) {
    super(problem?.detail || 'Request failed.')
    this.status = status
    this.problem = problem
    this.fieldErrors = problem?.errors ?? {}
  }
}

let config = {
  getToken: () => null,
  getUser: () => null, // { id, role } of the signed-in person; the saved-copy cache needs it

  refresh: async () => false,
  onSessionExpired: () => {},
}

export function configureHttp(next) {
  config = { ...config, ...next }
}

async function parse(response) {
  if (response.status === 204) return null
  const text = await response.text()
  let body
  try {
    body = text ? JSON.parse(text) : null
  } catch {
    body = null
  }
  if (!response.ok) throw new ApiError(response.status, body)
  return body
}

/** One HTTP call, no refresh logic. Used by the auth endpoints themselves. */
export async function rawRequest(path, { method = 'GET', body, token } = {}) {
  const headers = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`
  // Tells the backend to return the refresh token in the body (the app cannot use the website's cookie).
  if (isNative) headers['X-Client-Type'] = 'native'

  // The app talks to the backend cross-origin and never sends cookies; the website stays same-origin with its cookie.
  const init = { method, headers, credentials: isNative ? 'omit' : 'same-origin' }
  if (body !== undefined) init.body = JSON.stringify(body)

  let response
  try {
    response = await fetch(`${API_BASE}/api/v1${path}`, init)
  } catch {
    throw new ApiError(0, { detail: 'Cannot reach the server. Please check your connection.' })
  }
  return parse(response)
}

/** Authenticated call, nothing saved: on a 401, refresh once and retry once. */
async function authenticated(path, options = {}) {
  try {
    return await rawRequest(path, { ...options, token: config.getToken() })
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error

    const refreshed = await config.refresh()
    if (!refreshed) {
      config.onSessionExpired()
      throw error
    }
    return rawRequest(path, { ...options, token: config.getToken() })
  }
}

// If the server has not answered after this long and a saved copy exists, show the copy (the free server can take
// a minute to wake up). The real answer still arrives and refreshes the saved copy.
const SLOW_MS = 4000

/**
 * Authenticated call. Writes (anything but GET) clear the saved copies after they succeed. A GET for one of the
 * screens listed in services/dataCache.js may be answered from a saved copy; every other GET goes straight through.
 */
export async function request(path, options = {}) {
  const method = options.method ?? 'GET'
  if (method !== 'GET') {
    const result = await authenticated(path, options)
    clearAfterWrite(config.getUser())
    markLive()
    return result
  }

  const user = config.getUser()
  const freshMs = cachePolicy(user, path)
  if (freshMs === null) return authenticated(path, options)

  const saved = readCache(user, path)
  if (saved && freshMs > 0 && Date.now() - saved.t < freshMs) return saved.data

  const network = authenticated(path, options).then((data) => {
    // Never save for someone who has signed out (or switched) while this request was on its way.
    const current = config.getUser()
    if (current && current.id === user.id) writeCache(user, path, data)
    markLive()
    return data
  })
  if (!saved) return network

  return new Promise((resolve, reject) => {
    let answered = false
    const timer = setTimeout(() => {
      if (answered) return
      answered = true
      markSavedCopy(saved.t)
      resolve(saved.data)
    }, SLOW_MS)
    network.then(
      (data) => {
        if (answered) return
        answered = true
        clearTimeout(timer)
        resolve(data)
      },
      (error) => {
        if (answered) return // the saved copy was already shown; a late failure changes nothing
        answered = true
        clearTimeout(timer)
        if (error instanceof ApiError && error.status === 0) {
          markSavedCopy(saved.t) // no connection: show the saved copy
          resolve(saved.data)
        } else {
          reject(error)
        }
      },
    )
  })
}
