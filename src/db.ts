// IndexedDB, one record per collection. Everything stays on the device.
import type { Track } from './records'
import type { Account } from './sync'
import type { Data } from './types'

/** What is stored: the data, plus what sync needs to remember on this device. */
export interface Saved extends Data { track: Track; account: Account | null }

const STORE = 'data'
let dbPromise: Promise<IDBDatabase> | null = null

function open(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open('work-journal', 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  return dbPromise
}

export async function load(): Promise<Partial<Saved>> {
  const db = await open()
  return new Promise((resolve, reject) => {
    const s = db.transaction(STORE).objectStore(STORE)
    const keys = s.getAllKeys()
    const values = s.getAll()
    s.transaction.oncomplete = () => resolve(Object.fromEntries(keys.result.map((k, i) => [k, values.result[i]])))
    s.transaction.onerror = () => reject(s.transaction.error)
  })
}

/** Writes all the given collections, or none of them. */
export async function save(part: Partial<Saved>): Promise<void> {
  const db = await open()
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, 'readwrite')
    for (const [k, v] of Object.entries(part)) t.objectStore(STORE).put(v, k)
    t.oncomplete = () => resolve()
    t.onerror = t.onabort = () => reject(t.error)
  })
}

/** Tells the app's other open tabs that something was saved, so they don't write old data over it. */
const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('work-journal')
export const announce = () => channel?.postMessage('saved')
export function onOtherTab(fn: () => void): () => void {
  channel?.addEventListener('message', fn)
  return () => channel?.removeEventListener('message', fn)
}
