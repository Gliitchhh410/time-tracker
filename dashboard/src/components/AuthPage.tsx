import type { FormEvent } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { PasswordField } from './Common'

export function AuthPage({
  dark,
  busy,
  error,
  onSubmit,
}: {
  dark: boolean
  busy: boolean
  error: string
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}) {
  return (
    <main className={`app auth-page grid min-h-dvh place-items-center ${dark ? 'dark' : ''}`}>
      <section className="auth-stack flex flex-col" aria-label="Manager sign in">
        <header className="login-header flex items-center justify-center">
          <div className="auth-brand flex items-center justify-center">
            <img src="/hourglass.png" alt="" />
            <span>Time Tracker</span>
          </div>
        </header>
        <form
          className="auth-panel login grid w-full gap-[22px]"
          onSubmit={onSubmit}
          aria-labelledby="login-title"
        >
          <h1 id="login-title">Manager sign in</h1>
          {error && (
            <div className="notice error" role="alert">
              {error}
            </div>
          )}
          <label>
            Email address
            <input
              name="email"
              type="email"
              autoComplete="username"
              placeholder="name@example.com"
              required
            />
          </label>
          <PasswordField />
          <button className="primary" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
        <a className="api-link" href="/health" target="_blank" rel="noopener noreferrer">
          API connection status <ArrowUpRight aria-hidden="true" />
        </a>
      </section>
    </main>
  )
}
