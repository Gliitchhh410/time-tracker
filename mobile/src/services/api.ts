import Constants from 'expo-constants'
import { Platform } from 'react-native'
import type { LoginResponse } from '../../../shared/api'

function resolveApiUrl() {
  const configured = process.env.EXPO_PUBLIC_API_URL
  if (configured) return configured.replace(/\/$/, '')
  if (__DEV__ && Platform.OS !== 'web') {
    const host = Constants.expoConfig?.hostUri?.split(':')[0]
    if (host) return `http://${host}:3001`
  }
  return 'http://localhost:3000'
}

export const api = resolveApiUrl()

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

export type Session = LoginResponse & { email: string }

export async function request<T>(
  validate: (value: unknown) => value is T,
  path: string,
  token = '',
  method = 'GET',
  body?: object,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(api + path, {
    method,
    signal,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const result: unknown = await response.json()
  if (!response.ok) {
    const message =
      typeof result === 'object' &&
      result !== null &&
      'message' in result &&
      typeof result.message === 'string'
        ? result.message
        : 'Please try again.'
    throw new ApiError(response.status, message)
  }
  if (!validate(result))
    throw new ApiError(502, 'The server returned an unexpected response. Try again.')
  return result
}
