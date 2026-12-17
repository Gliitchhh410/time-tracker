import { useState, type ReactNode } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import type { Entry } from '../../../shared/api'
import { EmployeeActions } from './EmployeeActions'

export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>
}

export function PasswordField() {
  const [visible, setVisible] = useState(false)
  return (
    <div className="login-password">
      <label>
        Password
        <input
          name="password"
          type={visible ? 'text' : 'password'}
          autoComplete="current-password"
          placeholder="Enter your password"
          required
        />
      </label>
      <button
        type="button"
        aria-label={visible ? 'Hide password' : 'Show password'}
        onClick={() => setVisible(!visible)}
      >
        {visible ? <EyeOff /> : <Eye />}
      </button>
    </div>
  )
}

export function AttendanceAvatar({ active }: { active?: Entry }) {
  const paused = active?.breaks.some((item) => !item.end_at)
  const label = paused ? 'On break' : 'Working'
  return (
    <span className="attendance-avatar">
      <span className="avatar" aria-hidden="true" />
      {active && !active.clock_out && (
        <span
          className="attendance-dot"
          role="img"
          title={label}
          aria-label={label}
          data-state={paused ? 'break' : 'working'}
        />
      )}
    </span>
  )
}

export function PersonCell({ name, active, id }: { name: string; active?: Entry; id: string }) {
  return (
    <span className="person-cell">
      <EmployeeActions id={id} name={name}>
        <AttendanceAvatar active={active} />
      </EmployeeActions>
      {name}
    </span>
  )
}

export function Metric({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="metric">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}

export function Skeleton() {
  return <span className="report-placeholder" aria-hidden="true" />
}
