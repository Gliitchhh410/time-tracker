export type Session = { start: number; pausedAt: number; rest: number; end: number; day: string }
export const empty: Session = { start: 0, pausedAt: 0, rest: 0, end: 0, day: '' }
export const dateKey = (t: number) =>
  new Date(t).toLocaleDateString('sv-SE', { timeZone: 'Africa/Cairo' })
export const time = (t: number) =>
  t
    ? new Date(t).toLocaleTimeString('en-GB', {
        timeZone: 'Africa/Cairo',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—'
export const dayLabel = (
  d: string,
  options: Intl.DateTimeFormatOptions = { weekday: 'long', month: 'long', day: 'numeric' },
) => new Date(d).toLocaleDateString('en-US', { ...options, timeZone: 'UTC' })
export const add = (day: string, n: number) =>
  new Date(Date.parse(day) + 86400000 * n).toISOString().slice(0, 10)
export function timer(ms: number) {
  const seconds = Math.floor(Math.max(0, ms) / 1000)
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((v) => String(v).padStart(2, '0'))
    .join(':')
}
export const duration = (minutes: number) =>
  Math.floor(minutes / 60) + 'h ' + String(minutes % 60).padStart(2, '0') + 'm'
