import { initialFilters, pageSize, type EntryFilters } from '../services/workspace'
import { Search } from 'lucide-react'
import type { Entry, Profile } from '../../../shared/api'

import { EntryTable } from './EntriesTable'

export function EntriesPage({
  active,
  entries,
  employees,
  onSelect,
  filters,
  setFilters,
  total,
  loading = false,
}: {
  entries: Entry[]
  active: Entry[]
  filters: EntryFilters
  setFilters: (next: EntryFilters) => void
  total: number
  loading?: boolean
  employees: Profile[]
  onSelect: (entry: Entry) => void
}) {
  const { search, status, date: dateFilter, page } = filters
  const update = (patch: Partial<EntryFilters>) => setFilters({ ...filters, page: 1, ...patch })
  return (
    <>
      <div className="filters flex flex-wrap items-center gap-2.5">
        <label className="find flex min-w-0 items-center gap-2">
          <Search />
          <input
            placeholder="Search employees"
            value={search}
            onChange={(event) => update({ search: event.target.value })}
          />
        </label>
        <input
          aria-label="Filter date"
          type="date"
          value={dateFilter}
          onChange={(event) => update({ date: event.target.value })}
        />
        <select
          aria-label="Filter status"
          value={status}
          onChange={(event) => update({ status: event.target.value })}
        >
          <option value="">All statuses</option>
          {['pending', 'approved', 'corrected'].map((value) => (
            <option key={value} value={value}>
              {value[0].toUpperCase() + value.slice(1)}
            </option>
          ))}
        </select>
        <button
          className="link"
          onClick={() => {
            setFilters(initialFilters)
          }}
        >
          Clear
        </button>
      </div>
      <EntryTable
        active={active}
        entries={entries}
        loading={loading}
        name={(id) => employees.find((person) => person.id === id)?.name || 'Unknown employee'}
        select={onSelect}
      />
      {(total > pageSize || page > 1) && (
        <div className="range" aria-label="Entry pages">
          <button className="link" disabled={page <= 1} onClick={() => update({ page: page - 1 })}>
            Previous
          </button>
          <span>
            Page {page} of {Math.max(page, Math.ceil(total / pageSize))}
          </span>
          <button
            className="link"
            disabled={page * pageSize >= total}
            onClick={() => update({ page: page + 1 })}
          >
            Next
          </button>
        </div>
      )}
    </>
  )
}
