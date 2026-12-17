import { useCallback, useEffect, useRef, useState } from 'react'
import { Platform } from 'react-native'
import * as SecureStore from 'expo-secure-store'
import { isLogin } from '../services/responses'
import type { Session } from '../services/api'

const storageKey = 'time-tracker.employee'

async function readStoredSession(): Promise<string | null> {
  return Platform.OS === 'web'
    ? sessionStorage.getItem(storageKey)
    : SecureStore.getItemAsync(storageKey)
}

async function persistSession(session: Session | null): Promise<void> {
  const value = JSON.stringify(session)
  if (Platform.OS === 'web') {
    if (session) sessionStorage.setItem(storageKey, value)
    else sessionStorage.removeItem(storageKey)
  } else if (session) {
    await SecureStore.setItemAsync(storageKey, value)
  } else {
    await SecureStore.deleteItemAsync(storageKey)
  }
}

function decodeSession(value: string): Session | null {
  try {
    const candidate: unknown = JSON.parse(value)
    if (
      !isLogin(candidate) ||
      candidate.profile.role !== 'employee' ||
      !('email' in candidate) ||
      typeof candidate.email !== 'string'
    )
      return null
    return { ...candidate, email: candidate.email }
  } catch {
    return null
  }
}

export function useEmployeeSession(now: number, onExpired: () => void) {
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(false)
  const revision = useRef(0)
  const expiredHandler = useRef(onExpired)
  const expiryHandled = useRef(false)
  expiredHandler.current = onExpired

  useEffect(() => {
    let current = true
    const version = revision.current
    void (async () => {
      try {
        const saved = await readStoredSession()
        if (!current || version !== revision.current) return
        const restored = saved ? decodeSession(saved) : null
        if (restored && restored.expires_at * 1000 > Date.now()) setSession(restored)
        else if (saved) await persistSession(null)
      } finally {
        if (current) setReady(true)
      }
    })()
    return () => {
      current = false
    }
  }, [])

  useEffect(() => {
    if (session && now >= session.expires_at * 1000) {
      if (expiryHandled.current) return
      expiryHandled.current = true
      setSession(null)
      void persistSession(null)
        .catch(() => {})
        .finally(() => expiredHandler.current())
    } else if (!session) {
      expiryHandled.current = false
    }
  }, [now, session])

  const login = useCallback(async (next: Session) => {
    revision.current++
    await persistSession(next)
    expiryHandled.current = false
    setSession(next)
  }, [])
  const clear = useCallback(async () => {
    revision.current++
    setSession(null)
    await persistSession(null)
  }, [])

  return { session, ready, login, clear, setSession }
}
