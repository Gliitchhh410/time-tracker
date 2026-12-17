import type { FormEvent } from 'react'
import { Check } from 'lucide-react'
import type { Entry } from '../../../shared/api'
import { dateText, dayString, hours, localDateTime, timeText } from '../utils/time'
import Modal from './Modal'

export function EntryDialog({
  entry,
  close,
  name,
  busy,
  error,
  note,
  setNote,
  save,
  approve,
}: {
  entry: Entry
  close: () => void
  name: string
  busy: boolean
  error: string
  note: string
  setNote: (note: string) => void
  save: (event: FormEvent<HTMLFormElement>) => void
  approve: () => void
}) {
  return (
    <Modal title="Time entry" close={close}>
      {error && (
        <p role="alert" className="notice error">
          {error}
        </p>
      )}
      <p className="dialog-sub">
        {name} ·{' '}
        {dateText(dayString(new Date(entry.clock_in)), {
          weekday: 'long',
          month: 'long',
          day: 'numeric',
          year: 'numeric',
        })}
      </p>
      <div className="entry-facts">
        <span>
          Clock in <b>{timeText(entry.clock_in)}</b>
        </span>
        <span>
          Clock out <b>{timeText(entry.clock_out)}</b>
        </span>
        <span>
          Net time <b>{hours(entry.net_seconds)}</b>
        </span>
        <span>
          Status <b className="capitalize">{entry.status}</b>
        </span>
      </div>
      {entry.clock_out ? (
        <form onSubmit={save}>
          <label>
            Clock in
            <input
              required
              type="datetime-local"
              name="clock_in"
              defaultValue={localDateTime(entry.clock_in)}
            />
          </label>
          <label>
            Clock out
            <input
              required
              type="datetime-local"
              name="clock_out"
              defaultValue={localDateTime(entry.clock_out)}
            />
          </label>
          <label>
            Correction note
            <textarea
              required
              minLength={1}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Explain the correction"
            />
          </label>
          <div className="dialog-actions flex flex-wrap items-center gap-2">
            <button type="button" className="secondary" onClick={close}>
              Close
            </button>
            <button type="submit" className="primary" disabled={busy || !note.trim()}>
              Save correction
            </button>
            <button type="button" className="secondary" disabled={busy} onClick={approve}>
              <Check />
              Approve
            </button>
          </div>
        </form>
      ) : (
        <div className="dialog-actions flex flex-wrap items-center gap-2">
          <button className="secondary" onClick={close}>
            Close
          </button>
        </div>
      )}
    </Modal>
  )
}
