import { useEffect, useRef, useState } from 'react'
import { scheduleBrowserAlert, showBrowserAlert } from '../services/browserReminders'
import { Platform } from 'react-native'
import type { EmployeePage, Entry, Profile, Shift } from '../../../shared/api'

export function useReminderScheduling({
  demo,
  profile,
  reminders,
  shifts,
  entry,
  page,
  remotePushEnabled,
  onError,
}: {
  demo: boolean
  profile: Profile | null
  reminders: boolean[]
  shifts: Shift[]
  entry: Entry | null
  page: EmployeePage | null
  remotePushEnabled: boolean
  onError: (error: unknown) => void
}) {
  const errorHandler = useRef(onError)
  const [alert, setAlert] = useState<{ title: string } | null>(null)
  useEffect(() => {
    setAlert(null)
  }, [profile?.id])
  useEffect(() => {
    if (!alert) return
    const timer = setTimeout(() => setAlert(null), 7000)
    return () => clearTimeout(timer)
  }, [alert])
  function deliver(title: string) {
    setAlert({ title })
    showBrowserAlert(title)
  }
  errorHandler.current = onError
  const scheduleKey = [
    profile?.id,
    reminders.join(),
    shifts.map((shift) => shift.id + shift.planned_start).join(','),
    entry?.id,
    entry?.clock_out,
    entry?.breaks.length,
    entry?.breaks.at(-1)?.end_at,
  ].join(':')

  useEffect(() => {
    const web = Platform.OS === 'web'
    const cancel: Array<() => void> = []
    // Browsing another week should leave the actual upcoming reminders intact.
    if (profile && !demo && !remotePushEnabled && reminders.some(Boolean) && !page) return
    let current = true
    void (async () => {
      const notifications = web ? null : await import('expo-notifications')
      if (!current) return
      if (notifications) await notifications.cancelAllScheduledNotificationsAsync()
      if (remotePushEnabled || (demo && !web) || !profile || !page) return
      async function schedule(at: number, title: string) {
        if (!current) return
        if (!notifications) {
          cancel.push(scheduleBrowserAlert(at, () => deliver(title)))
          return
        }
        if (current && at > Date.now())
          await notifications.scheduleNotificationAsync({
            content: { title },
            trigger: {
              type: notifications.SchedulableTriggerInputTypes.DATE,
              date: new Date(at),
            },
          })
      }
      if (reminders[0])
        for (const shift of shifts)
          await schedule(
            Date.parse(shift.planned_start) - 900000,
            'Your shift starts in 15 minutes',
          )
      if (reminders[1] && entry && !entry.clock_out && !entry.breaks.some((item) => !item.end_at)) {
        const paused = entry.breaks.reduce(
          (sum, item) => sum + Date.parse(item.end_at!) - Date.parse(item.start_at),
          0,
        )
        for (const rule of page.break_rules)
          if (paused < rule.required_break_minutes * 60000)
            await schedule(
              Date.parse(entry.clock_in) + paused + rule.min_work_minutes * 60000,
              'Time for a break',
            )
      }
    })().catch((error) => errorHandler.current(error))
    return () => {
      current = false
      cancel.forEach((stop) => stop())
    }
  }, [scheduleKey, page, remotePushEnabled, demo, profile])
  return {
    alert,
    deliver,
    dismiss: () => setAlert(null),
    test: () => deliver('Test reminder · Your shift starts in 15 minutes'),
  }
}
