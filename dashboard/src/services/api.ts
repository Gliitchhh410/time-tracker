import type { Entry, LoginResponse, Profile, Shift, StaffPage, Summary } from '../../../shared/api'

export const API = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '')

export async function api<T>(
  path: string,
  token?: string,
  options: RequestInit = {},
  validate?: (value: unknown) => value is T,
): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  })
  if (!response.ok) {
    let message = `Request failed (${response.status})`
    try {
      const body: unknown = await response.json()
      if (
        typeof body === 'object' &&
        body !== null &&
        'message' in body &&
        typeof body.message === 'string'
      )
        message = body.message
    } catch {
      /* Keep the status based message for non-JSON responses. */
    }
    throw new Error(response.status === 401 && token ? 'Session expired. Please sign in.' : message)
  }
  if (response.status === 204) {
    if (validate) throw new Error('Unexpected empty response from the server.')
    return undefined as T
  }
  const value: unknown = await response.json()
  if (validate && !validate(value))
    throw new Error('The server returned data in an unexpected format.')
  return value as T
}

const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null
export const isProfile = (value: unknown): value is Profile =>
  record(value) &&
  typeof value.id === 'string' &&
  typeof value.name === 'string' &&
  (value.role === 'employee' || value.role === 'manager' || value.role === 'admin')
export const isProfileList = (value: unknown): value is Profile[] =>
  Array.isArray(value) && value.every(isProfile)
export const isShiftList = (value: unknown): value is Shift[] =>
  Array.isArray(value) &&
  value.every((row) => record(row) && typeof row.id === 'string' && typeof row.user_id === 'string')
const isEntry = (value: unknown): value is Entry =>
  record(value) &&
  typeof value.id === 'string' &&
  typeof value.user_id === 'string' &&
  typeof value.clock_in === 'string' &&
  Array.isArray(value.breaks)
export const isEntryPage = (value: unknown): value is StaffPage =>
  record(value) &&
  Array.isArray(value.items) &&
  value.items.every(isEntry) &&
  typeof value.total === 'number' &&
  typeof value.server_time === 'string'
export const isSummary = (value: unknown): value is Summary =>
  record(value) &&
  record(value.totals) &&
  Array.isArray(value.rows) &&
  typeof value.from === 'string' &&
  typeof value.to === 'string'
export const isLoginResponse = (value: unknown): value is LoginResponse =>
  record(value) && typeof value.access_token === 'string' && isProfile(value.profile)

export function q(values: Record<string, string | undefined>) {
  const params = new URLSearchParams()
  Object.entries(values).forEach(([key, value]) => {
    if (value) params.set(key, value)
  })
  return params.toString()
}
