import { useEffect, useRef } from 'react'
import { Platform } from 'react-native'
import { api } from '../services/api'

export function useManagerPokes(token: string | undefined, notify: (title: string) => void) {
  const latest = useRef(notify)
  latest.current = notify
  useEffect(() => {
    if (!token || Platform.OS !== 'web') return
    const controller = new AbortController()
    const { signal } = controller
    let retry: number | undefined
    async function listen() {
      try {
        const response = await fetch(api + '/push/events', {
          signal,
          headers: { Authorization: 'Bearer ' + token },
        })
        if (response.status === 401 || response.status === 403) return
        if (
          !response.ok ||
          !response.body ||
          !response.headers.get('content-type')?.includes('text/event-stream')
        )
          throw Error('Stream unavailable')
        const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
        let text = ''
        while (!signal.aborted) {
          const { value, done } = await reader.read()
          if (done || signal.aborted) break
          const lines = (text + value).split('\n')
          text = lines.pop() ?? ''
          if (lines.includes('data: poke'))
            latest.current('Your manager would like you to check in.')
        }
      } catch {
        // Reconnect after a temporary network interruption.
      }
      if (!signal.aborted) retry = window.setTimeout(listen, 5000)
    }
    void listen()
    return () => {
      controller.abort()
      window.clearTimeout(retry)
    }
  }, [token])
}
