import { useEffect } from 'react'
import { API } from '../services/api'

// Fetch allows a bearer header without putting a session token into the URL.
export function useAttendanceFeed(token: string, reload: () => Promise<void>) {
  useEffect(() => {
    if (!token) return
    const controller = new AbortController()
    const { signal } = controller
    let retry: number | undefined
    let update: number | undefined
    const refresh = () => {
      window.clearTimeout(update)
      update = window.setTimeout(() => {
        if (!document.hidden && !signal.aborted) void reload()
      }, 250)
    }
    async function listen() {
      try {
        const response = await fetch(API + '/attendance/events', {
          signal,
          headers: { Authorization: 'Bearer ' + token },
        })
        if (response.status === 401 || response.status === 403) {
          refresh()
          return
        }
        if (
          !response.ok ||
          !response.body ||
          !response.headers.get('content-type')?.includes('text/event-stream')
        )
          throw Error('Stream unavailable')
        const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
        let buffer = ''
        while (!signal.aborted) {
          const { done, value } = await reader.read()
          if (done) break
          const lines = (buffer + value).split('\n')
          buffer = lines.pop() ?? ''
          if (lines.includes('data: refresh')) refresh()
        }
      } catch {
        // Normal polling remains active while the stream reconnects.
      }
      if (!signal.aborted) retry = window.setTimeout(() => void listen(), 5000)
    }
    void listen()
    return () => {
      controller.abort()
      window.clearTimeout(retry)
      window.clearTimeout(update)
    }
  }, [token, reload])
}
