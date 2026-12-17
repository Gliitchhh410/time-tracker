import { useEffect, useState } from 'react'
import './health.css'

const apiUrl = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '')

async function checkHealth(signal: AbortSignal) {
  const response = await fetch(`${apiUrl}/health`, { signal })
  if (!response.ok) throw new Error(`API returned HTTP ${response.status}`)
  const body: unknown = await response.json()
  if (!body || typeof body !== 'object' || !('status' in body) || body.status !== 'ok') {
    throw new Error('Unexpected health response')
  }
}

export default function Health() {
  const [attempt, retry] = useState(0)
  const [result, setResult] = useState<string | null>(null)
  useEffect(() => {
    const controller = new AbortController()
    checkHealth(controller.signal).then(
      () => {
        if (!controller.signal.aborted) setResult('')
      },
      (error: unknown) => {
        if (!controller.signal.aborted) {
          setResult(error instanceof Error ? error.message : 'Could not reach the API')
        }
      },
    )
    return () => controller.abort()
  }, [attempt])

  return (
    <main className="app api">
      <section className="surface" aria-live="polite">
        <h1>{result === null ? 'Checking API…' : result ? 'API unavailable' : 'API connected'}</h1>
        <p>{apiUrl}/health</p>
        {result && <p role="alert">{result}</p>}
        <button
          className="primary"
          disabled={result === null}
          onClick={() => {
            setResult(null)
            retry(attempt + 1)
          }}
        >
          Retry connection
        </button>
      </section>
    </main>
  )
}
