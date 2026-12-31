// Splits the app's data into small records for sync, so two devices only clash when both change the same thing.
// A habit's ticks are one record per day, and each journal day is its own record.
import type { Data, Habit, ListKey } from './types'

/** Record key, such as "items/abc" or "ticks/piano-practice/2027-01-06", to its value. */
export type Records = Map<string, unknown>
export interface Track {
  /** When each record last changed (ms), kept for deleted ones too. */
  times: Record<string, number>
  /** Changes not sent yet. */
  dirty: Record<string, true>
  /** For journal days: the newest version this device has sent or received. Anything newer came from another device. */
  seen: Record<string, number>
}
const copy = (t: Track): Track => ({ times: { ...t.times }, dirty: { ...t.dirty }, seen: { ...t.seen } })
export interface Row { store: string; id: string; data: unknown; deleted: boolean; modified: number; synced_at?: string }

const LISTS: ListKey[] = ['items', 'team', 'events', 'habits', 'goals', 'lists', 'entries', 'people', 'cats']

export function flatten(d: Data): Records {
  const out: Records = new Map()
  for (const list of LISTS)
    for (const r of d[list]) {
      if (list === 'habits') {
        const { done, ...habit } = r as Habit
        out.set('habits/' + r.id, habit)
        for (const day of done) out.set(`ticks/${r.id}/${day}`, true)
      } else out.set(`${list}/${r.id}`, r)
    }
  for (const [day, text] of Object.entries(d.notes)) out.set('notes/' + day, text)
  out.set('settings/colors', d.colors)
  return out
}

/** Puts records back together, keeping the order things already have on this device. */
export function unflatten(records: Records): Data {
  const d: Data = { items: [], team: [], events: [], habits: [], goals: [], lists: [], entries: [], people: [], cats: [], notes: {}, colors: {} }
  const ticks = new Map<string, string[]>()
  for (const [key, value] of records) {
    const at = key.indexOf('/')
    const kind = key.slice(0, at)
    const id = key.slice(at + 1)
    if (kind === 'notes') d.notes[id] = value as string
    else if (kind === 'settings') d.colors = value as Data['colors']
    else if (kind === 'ticks') {
      const habit = id.slice(0, -11)
      ticks.set(habit, [...(ticks.get(habit) ?? []), id.slice(-10)])
    } else (d[kind as ListKey] as unknown[]).push(value)
  }
  d.habits = d.habits.map((h) => ({ ...h, done: ticks.get(h.id) ?? [] }))
  return d
}

const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b)

/** Notes every record that differs between two versions of the data. */
export function track(t: Track, before: Data, after: Data, now: number): Track {
  const a = flatten(before)
  const b = flatten(after)
  const next = copy(t)
  for (const key of new Set([...a.keys(), ...b.keys()]))
    if (!same(a.get(key), b.get(key))) {
      // Always later than the version it replaces, even if this device's clock is slow.
      next.times[key] = Math.max(now, (next.times[key] ?? 0) + 1)
      next.dirty[key] = true
    }
  return next
}

/** On sign-in, everything here is offered to the other devices, deletions included. */
export function allDirty(t: Track, d: Data): Track {
  return { ...t, dirty: Object.fromEntries([...flatten(d).keys(), ...Object.keys(t.times)].map((k) => [k, true as const])) }
}

export function toRows(t: Track, d: Data): Row[] {
  const all = flatten(d)
  return Object.keys(t.dirty).map((key) => {
    const at = key.indexOf('/')
    return { store: key.slice(0, at), id: key.slice(at + 1), data: all.get(key) ?? null, deleted: !all.has(key), modified: Math.max(1, t.times[key] ?? 0) }
  })
}

/** Call before sending, in case the answer never arrives. */
export function markSending(t: Track, rows: Row[]): Track {
  const next = copy(t)
  for (const r of rows) if (r.store === 'notes') next.seen['notes/' + r.id] = Math.max(r.modified, next.seen['notes/' + r.id] ?? 0)
  return next
}

/** Marks rows as sent, except those that changed again meanwhile. */
export function markSent(t: Track, rows: Row[]): Track {
  const next = copy(t)
  for (const r of rows) {
    const key = `${r.store}/${r.id}`
    if (Math.max(1, next.times[key] ?? 0) !== r.modified) continue
    next.times[key] = r.modified
    delete next.dirty[key]
  }
  return next
}

/** Takes in other devices' rows. The newest change to a record wins, except that two versions of a journal day are both kept. */
export function applyRows(t: Track, d: Data, rows: Row[], now: number, valid: (store: string, id: string, data: unknown) => boolean): { track: Track; data: Data; changed: boolean } {
  const next = copy(t)
  const all = flatten(d)
  let changed = false
  for (const r of rows) {
    const key = `${r.store}/${r.id}`
    if (!valid(r.store, r.id, r.deleted ? undefined : r.data)) continue
    const mine = all.get(key)
    const theirs = r.deleted ? undefined : r.data
    if (r.store === 'notes') {
      const seen = next.seen[key] ?? 0
      next.seen[key] = Math.max(seen, r.modified)
      const bothWrote = r.modified > seen && (next.times[key] ?? 0) > seen
      if (bothWrote && typeof mine === 'string' && typeof theirs === 'string' && mine !== theirs) {
        const text = mine.includes(theirs) ? mine : theirs.includes(mine) ? theirs : `${theirs}\n\n${mine}`
        all.set(key, text)
        next.times[key] = Math.max(now, r.modified + 1, (next.times[key] ?? 0) + 1)
        next.dirty[key] = true
        changed = true
        continue
      }
    }
    if (r.modified <= (next.times[key] ?? 0)) continue
    next.times[key] = r.modified
    delete next.dirty[key]
    if (same(mine, theirs)) continue
    if (theirs === undefined) all.delete(key)
    else all.set(key, theirs)
    changed = true
  }
  return { track: next, data: changed ? unflatten(all) : d, changed }
}
