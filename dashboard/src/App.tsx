import { useEffect, useState } from 'react'
import './index.css'

type Health = { status: 'ok' }
const apiUrl = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '')

export default function App() {
  const [health, setHealth] = useState<Health | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function checkHealth() {
    setLoading(true)
    setError('')
    setHealth(null)
    try {
      const response = await fetch(`${apiUrl}/health`)
      if (!response.ok) throw new Error(`API returned HTTP ${response.status}`)
      const body: unknown = await response.json()
      if (!body || typeof body !== 'object' || !('status' in body) || body.status !== 'ok') {
        throw new Error('Unexpected health response')
      }
      setHealth(body as Health)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not reach the API')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void checkHealth()
  }, [])

  return (
    <main className="page">
      <section className="card" aria-live="polite">
        <span className="eyebrow">TIME TRACKER · CONNECTIVITY CHECK</span>
        <h1>Dashboard setup</h1>
        <p className="muted">This temporary screen checks that the dashboard can reach the API.</p>
        <div className={`status ${health ? 'success' : error ? 'failure' : ''}`}>
          <span className="dot" />
          {loading
            ? 'Checking API…'
            : health
              ? 'API connected'
              : error
                ? 'API unavailable'
                : 'Waiting'}
        </div>
        {health && (
          <p className="detail">
            GET <code>/health</code> returned <code>{health.status}</code>.
          </p>
        )}
        {error && <p className="detail error">{error}</p>}
        <p className="endpoint">{apiUrl}/health</p>
        <button onClick={() => void checkHealth()} disabled={loading}>
          {loading ? 'Checking…' : 'Retry connection'}
        </button>
      </section>
    </main>
  )
}
