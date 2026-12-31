import { isHex, ROLES } from './theme.ts'
import type { Data, List } from './types'

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8)

/** The same ids on every device, so two devices that both start with these don't end up with two of each. */
export const starterLists = (): List[] => [{ id: 'groceries', name: 'Groceries', day: 5 }, { id: 'look-into', name: 'To look into' }]

/** What a new phone starts with. No sample tasks: names and work are for the person to add. */
export function starter(today: string): Data {
  const named = (names: string[]) => names.map((name) => ({ id: name.toLowerCase().replace(/\W+/g, '-'), name }))
  return {
    items: [], team: [], events: [], goals: [], notes: {}, people: [], colors: {},
    lists: starterLists(), entries: [],
    cats: named(['Infra', 'Code', 'Reviews', 'Docs']),
    habits: named(['Piano practice', 'Language learning', 'Theory']).map((h) => ({ ...h, created: today, done: [] })),
  }
}

export const backupText = (data: Data) => JSON.stringify({ app: 'work-journal', version: 2, data }, null, 1)

const str = (v: unknown): v is string => typeof v === 'string'
const day = (v: unknown) => str(v) && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))
const optDay = (v: unknown) => v === undefined || day(v)
type Rec = Record<string, unknown>
const CHECK: Record<string, (r: Rec) => boolean> = {
  items: (r) => str(r.text) && str(r.cat) && str(r.person) && day(r.date) && optDay(r.done),
  team: (r) => str(r.text) && str(r.person) && (r.by === 'me' || r.by === 'them') && day(r.date) && optDay(r.done),
  events: (r) => str(r.text) && (r.kind === 'Event' || r.kind === 'Plan') && day(r.date) && str(r.time) && /^(\d\d:\d\d)?$/.test(r.time),
  habits: (r) => str(r.name) && day(r.created) && Array.isArray(r.done) && r.done.every(day),
  goals: (r) => str(r.text) && str(r.month) && /^\d{4}-\d{2}$/.test(r.month) && Number.isInteger(r.steps) && Number.isInteger(r.total) && (r.total as number) > 0 && (r.total as number) <= 50,
  lists: (r) => str(r.name) && (r.day === undefined || (Number.isInteger(r.day) && (r.day as number) >= 0 && (r.day as number) <= 6)),
  entries: (r) => str(r.text) && str(r.list) && optDay(r.done),
  people: (r) => str(r.name),
  cats: (r) => str(r.name),
}

/** Whether a record from another device is one this version understands. `data` is undefined for a deletion. */
export function validRecord(store: string, id: string, data: unknown): boolean {
  if (store === 'notes') return day(id) && (data === undefined || str(data))
  if (store === 'ticks') return /^.+\/\d{4}-\d{2}-\d{2}$/.test(id) && (data === undefined || data === true)
  if (store === 'settings') return id === 'colors' && typeof data === 'object' && !!data && Object.values(data).every(isHex)
  if (!Object.hasOwn(CHECK, store)) return false
  if (data === undefined) return true
  if (typeof data !== 'object' || !data || (data as Rec).id !== id) return false
  return CHECK[store](store === 'habits' ? { ...data, done: [] } : (data as Rec))
}

/** Reads a backup file, or throws when any part of it isn't one of ours. */
export function readBackup(text: string): Data {
  const file = JSON.parse(text)
  const d = file?.data
  if (file?.app !== 'work-journal' || (file.version !== 1 && file.version !== 2) || typeof d !== 'object' || !d) throw new Error('not a backup')
  if (file.version === 1) Object.assign(d, { lists: starterLists(), entries: [] }) // from before lists
  const out: Rec = {}
  for (const [key, ok] of Object.entries(CHECK)) {
    if (!Array.isArray(d[key]) || !d[key].every((r: Rec) => r && str(r.id) && ok(r))) throw new Error('bad ' + key)
    out[key] = d[key]
  }
  if (typeof d.notes !== 'object' || !d.notes || !Object.entries(d.notes).every(([k, v]) => day(k) && str(v))) throw new Error('bad notes')
  out.notes = d.notes
  out.colors = Object.fromEntries(ROLES.map((r) => [r.key, d.colors?.[r.key]]).filter(([, c]) => isHex(c)))
  return out as unknown as Data
}
