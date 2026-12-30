// Dates are 'YYYY-MM-DD' strings in the phone's own time zone. Arithmetic runs in UTC so clock changes can't shift a day.
const DAY = 86400000
const pad = (n: number) => String(n).padStart(2, '0')
const ms = (d: string) => Date.parse(d + 'T00:00:00Z')
const iso = (t: number) => new Date(t).toISOString().slice(0, 10)

export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export function today(now = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}
export const addDays = (d: string, n: number) => iso(ms(d) + n * DAY)
/** 0 = Monday … 6 = Sunday */
export const weekday = (d: string) => (new Date(ms(d)).getUTCDay() + 6) % 7
export const dayNum = (d: string) => Number(d.slice(8))
export const monthOf = (d: string) => d.slice(0, 7)
export const monday = (d: string) => addDays(d, -weekday(d))
export const weekOf = (d: string) => Array.from({ length: 7 }, (_, i) => addDays(monday(d), i))
export function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number)
  const t = y * 12 + m - 1 + n
  return `${Math.floor(t / 12)}-${pad((t % 12) + 1)}`
}
export function daysIn(month: string): string[] {
  const [y, m] = month.split('-').map(Number)
  return Array.from({ length: new Date(Date.UTC(y, m, 0)).getUTCDate() }, (_, i) => `${month}-${pad(i + 1)}`)
}
/** Moves to another month, keeping the day where that month has it. */
export function shiftMonth(d: string, n: number): string {
  const days = daysIn(addMonths(monthOf(d), n))
  return days[Math.min(dayNum(d), days.length) - 1]
}
export const monthName = (month: string) => `${MONTHS[Number(month.slice(5)) - 1]} ${month.slice(0, 4)}`
/** "Wed 6" in the month being looked at, "Wed 6 Jan" outside it. */
export function short(d: string, near: string): string {
  const s = `${DAYS[weekday(d)].slice(0, 3)} ${dayNum(d)}`
  return monthOf(d) === monthOf(near) ? s : `${s} ${MONTHS[Number(d.slice(5, 7)) - 1].slice(0, 3)}`
}
export function weekTitle(d: string): string {
  const a = monday(d)
  const z = addDays(a, 6)
  const m = (x: string) => MONTHS[Number(x.slice(5, 7)) - 1]
  return monthOf(a) === monthOf(z) ? `${dayNum(a)} to ${dayNum(z)} ${m(z)}` : `${dayNum(a)} ${m(a).slice(0, 3)} to ${dayNum(z)} ${m(z).slice(0, 3)}`
}
export function clock(at: string): string {
  const [h, m] = at.split(':')
  return `${Number(h) % 12 || 12}:${m} ${Number(h) < 12 ? 'am' : 'pm'}`
}
/** Days in a row up to today. Today not being ticked yet does not break the run. */
export function streak(done: readonly string[], now: string): number {
  const did = new Set(done)
  let n = 0
  for (let d = did.has(now) ? now : addDays(now, -1); did.has(d); d = addDays(d, -1)) n++
  return n
}
