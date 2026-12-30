import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import * as db from './db'
import { newId, starter } from './data'
import { today } from './dates'
import { applyTheme } from './theme'
import type { Data, Edit, ListKey, Tab } from './types'

interface Toast { text: string; undo: () => void }
interface Store {
  data: Data
  now: string
  date: string
  setDate: (d: string) => void
  tab: Tab
  setTab: (t: Tab) => void
  edit: Edit | null
  setEdit: (e: Edit | null) => void
  update: <K extends keyof Data>(key: K, fn: (v: Data[K]) => Data[K]) => void
  /** Changes one record, or adds it when `id` is missing. */
  put: (key: ListKey, id: string | undefined, values: object) => void
  remove: (key: ListKey, id: string, label: string) => void
  replaceAll: (d: Data) => void
  toast: Toast | null
  notSaved: boolean
}
const Ctx = createContext<Store | null>(null)
export function useStore(): Store {
  const s = useContext(Ctx)
  if (!s) throw new Error('useStore outside StoreProvider')
  return s
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Data | null>(null)
  const latest = useRef<Data | null>(null)
  const [notSaved, setNotSaved] = useState(false)
  const [now, setNow] = useState(() => today())
  const [date, setDate] = useState(now)
  const [tab, setTabState] = useState<Tab>('Day')
  const [edit, setEdit] = useState<Edit | null>(null)
  const [toast, setToast] = useState<Toast | null>(null)

  const commit = useCallback((part: Partial<Data>) => {
    latest.current = { ...latest.current!, ...part }
    setData(latest.current)
    db.save(part).then(() => setNotSaved(false), () => setNotSaved(true))
  }, [])

  useEffect(() => {
    const first = starter(today())
    db.load().then(
      (saved) => {
        latest.current = { ...first, ...saved }
        setData(latest.current)
        if (!saved.habits) commit(first)
        navigator.storage?.persist?.().catch(() => {})
      },
      () => {
        latest.current = first
        setData(first)
        setNotSaved(true)
      },
    )
  }, [commit])

  // The app can stay open for days: move on at midnight, or when it comes back to the front.
  useEffect(() => {
    const tick = () => {
      const t = today()
      setNow((was) => {
        if (was !== t) setDate((d) => (d === was ? t : d))
        return t
      })
    }
    const timer = setInterval(tick, 30000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 7000)
    return () => clearTimeout(timer)
  }, [toast])

  const colors = data?.colors
  useEffect(() => applyTheme(colors ?? {}), [colors])

  const store = useMemo<Store | null>(() => {
    if (!data) return null
    const update: Store['update'] = (key, fn) => commit({ [key]: fn(latest.current![key]) } as Partial<Data>)
    const list = (key: ListKey, fn: (v: { id: string }[]) => { id: string }[]) => commit({ [key]: fn(latest.current![key]) } as Partial<Data>)
    return {
      data, now, date, setDate, tab, edit, setEdit, toast, notSaved, update,
      setTab: (t) => {
        setTabState(t)
        window.scrollTo(0, 0)
      },
      put: (key, id, values) => list(key, (v) => (id ? v.map((r) => (r.id === id ? { ...r, ...values } : r)) : [...v, { id: newId(), ...values }])),
      remove: (key, id, label) => {
        const at = latest.current![key].findIndex((r) => r.id === id)
        if (at < 0) return
        const gone = latest.current![key][at]
        list(key, (v) => v.filter((r) => r.id !== id))
        setToast({
          text: `Deleted “${label}”`,
          undo: () => {
            list(key, (v) => [...v.slice(0, at), gone, ...v.slice(at)])
            setToast(null)
          },
        })
      },
      replaceAll: (d) => {
        commit(d)
        setToast(null)
      },
    }
  }, [data, now, date, tab, edit, toast, notSaved, commit])

  return store && <Ctx.Provider value={store}>{children}</Ctx.Provider>
}
