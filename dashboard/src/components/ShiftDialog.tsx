import { useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { dateText, dayString, timeText } from '../utils/time'
import type { Profile, Shift } from '../../../shared/api'
import Modal from './Modal'
import { ShiftForm } from './PlannerViews'

export function ShiftDialog({
  shift,
  close,
  employees,
  busy,
  error,
  initialUser,
  initialDay,
  save,
  cancel,
}: {
  shift: Shift | null
  close: () => void
  employees: Profile[]
  busy: boolean
  error: string
  initialUser: string
  initialDay: string
  save: (event: FormEvent<HTMLFormElement>) => void
  cancel: () => void
}) {
  const [confirming, setConfirming] = useState(false)
  const keep = useRef<HTMLButtonElement>(null)
  const trigger = useRef<HTMLElement | null>(null)
  useLayoutEffect(() => {
    if (confirming) keep.current?.focus()
    else trigger.current?.focus()
  }, [confirming])
  const back = () => setConfirming(false)
  const employee = employees.find((person) => person.id === shift?.user_id)
  return (
    <Modal
      title={confirming ? 'Cancel this shift?' : shift ? 'Edit shift' : 'Add shift'}
      close={confirming ? back : close}
    >
      {confirming && shift && (
        <>
          <p className="dialog-sub">
            This will remove the shift from {employee ? employee.name + '’s' : 'the employee’s'}{' '}
            schedule.
          </p>
          <div className="shift-summary">
            <strong>
              {dateText(dayString(new Date(shift.planned_start)), {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              })}
            </strong>
            <span>
              {timeText(shift.planned_start)} – {timeText(shift.planned_end)} · {shift.location}
            </span>
          </div>
          <div className="dialog-actions justify-end">
            <button ref={keep} type="button" className="secondary" onClick={back}>
              Keep shift
            </button>
            <button
              type="button"
              className="primary"
              disabled={busy}
              onClick={() => {
                back()
                cancel()
              }}
            >
              Cancel shift
            </button>
          </div>
        </>
      )}
      <div hidden={confirming}>
        {error && (
          <p role="alert" className="notice error">
            {error}
          </p>
        )}
        <ShiftForm
          shift={shift}
          initialUser={initialUser}
          initialDay={initialDay}
          employees={employees}
          busy={busy}
          save={save}
          cancel={() => {
            trigger.current = document.activeElement as HTMLElement | null
            setConfirming(true)
          }}
          close={close}
        />
      </div>
    </Modal>
  )
}
