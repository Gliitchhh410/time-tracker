/** Wire contracts. Backend Zod schemas are checked against these types at compile time. */
export type Profile = {
  id: string
  name: string
  role: 'employee' | 'manager' | 'admin'
  weekly_target_hours: number
  avatar_path: string | null
}
export type Shift = {
  id: string
  user_id: string
  planned_start: string
  planned_end: string
  location: string
  cancelled_at: string | null
}
export type Break = {
  id: string
  time_entry_id: string
  start_at: string
  end_at: string | null
}
export type Entry = {
  id: string
  user_id: string
  employee_name?: string
  shift_id: string
  shift: Shift
  clock_in: string
  clock_out: string | null
  status: 'pending' | 'approved' | 'corrected'
  corrected_by: string | null
  correction_note: string | null
  breaks: Break[]
  net_seconds: number
  overtime_seconds: number
  break_shortfall_seconds: number
}
export type Summary = {
  period: 'day' | 'week' | 'month'
  from: string
  to: string
  totals: {
    net_seconds: number
    overtime_seconds: number
    late_arrivals: number
  }
  clocked_in_now: number
  late_today: number
  rows: Array<{
    user_id: string
    name: string
    date: string
    weekly_target_hours: number
    net_seconds: number
    overtime_seconds: number
    late_arrivals: number
  }>
}

export interface LoginResponse {
  access_token: string
  expires_at: number
  profile: Profile
}
export interface StaffPage {
  pending_count?: number
  items: Entry[]
  total: number
  page: number
  server_time: string
}
export interface EmployeePage extends Pick<StaffPage, 'items' | 'server_time'> {
  total?: number
  page?: number
  open_entry: Entry | null
  break_rules: Array<{ min_work_minutes: number; required_break_minutes: number }>
}
