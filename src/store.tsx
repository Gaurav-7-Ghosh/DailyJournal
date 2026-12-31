import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import * as db from './db'
import { newId, starter, validRecord } from './data'
import { today } from './dates'
import { allDirty, applyRows, markSending, markSent, toRows, track, type Track } from './records'
import { checkProject, connect, SignedOut, signIn, type Account } from './sync'
import { applyTheme } from './theme'
import type { Data, Edit, Entry, ListKey, Tab } from './types'

interface Toast { text: string; undo: () => void }
interface SyncInfo { account: Account | null; busy: boolean; error: string; waiting: number }
interface Store {
  data: Data
  now: string
  date: string
  setDate: (d: string) => void
  tab: Tab
  setTab: (t: Tab) => void
  /** The list open on the Lists tab. */
  list: string
  setList: (id: string) => void
  edit: Edit | null
  setEdit: (e: Edit | null) => void
  update: <K extends keyof Data>(key: K, fn: (v: Data[K]) => Data[K]) => void
  /** Changes one record, or adds it when `id` is missing. */
  put: (key: ListKey, id: string | undefined, values: object) => void
  /** Deleting a list deletes what is on it too. */
  remove: (key: ListKey, id: string, label: string) => void
  /** Takes ticked-off things off a list. */
  clearDone: (entries: Entry[]) => void
  replaceAll: (d: Data) => void
  toast: Toast | null
  notSaved: boolean
  sync: SyncInfo
  syncNow: () => Promise<void>
  /** Throws with a message to show when the details are wrong. */
  startSync: (url: string, key: string, email: string, password: string) => Promise<void>
  stopSync: () => void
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
  const [list, setList] = useState('')
  const [edit, setEdit] = useState<Edit | null>(null)
  const [toast, setToast] = useState<Toast | null>(null)

  const tracked = useRef<Track>({ times: {}, dirty: {}, seen: {} })
  const account = useRef<Account | null>(null)
  const [info, setInfo] = useState<SyncInfo>({ account: null, busy: false, error: '', waiting: 0 })
  const show = useCallback((change: Partial<SyncInfo> = {}) => {
    setInfo((was) => ({ ...was, ...change, account: account.current, waiting: account.current?.auth ? Object.keys(tracked.current.dirty).length : 0 }))
  }, [])

  const write = useCallback(
    (part: Partial<db.Saved>) =>
      db.save(part).then(
        () => {
          setNotSaved(false)
          db.announce()
        },
        () => setNotSaved(true),
      ),
    [],
  )
  /** A change made on this device. The data and the note of what changed are saved together. */
  const commit = useCallback((part: Partial<Data>) => {
    commits.current++
    const before = latest.current!
    const after = { ...before, ...part }
    tracked.current = track(tracked.current, before, after, Date.now())
    latest.current = after
    setData(after)
    void write({ ...part, track: tracked.current })
    show()
  }, [write, show])

  const running = useRef(false)
  const commits = useRef(0)
  const reload = useRef(() => {})
  const stale = useRef(false)
  const runSync = useCallback(async () => {
    if (running.current || !account.current?.auth) return
    running.current = true
    show({ busy: true })
    const setAccount = (change: Partial<Account>) => {
      account.current = { ...account.current!, ...change }
      return write({ account: account.current })
    }
    try {
      const user = account.current.auth.userId
      const still = () => account.current?.auth?.userId === user // not signed out meanwhile
      const server = connect(account.current, async (a) => {
        if (still()) await setAccount({ auth: a.auth })
      })
      const { rows, cursor } = await server.pull()
      if (!still()) return
      const got = applyRows(tracked.current, latest.current!, rows, Date.now(), validRecord)
      tracked.current = got.track
      latest.current = got.data
      if (got.changed) setData(got.data)
      await write({ ...(got.changed ? got.data : {}), track: got.track, account: (account.current = { ...account.current!, cursor }) })
      const out = toRows(tracked.current, latest.current!)
      for (let i = 0; i < out.length; i += 200) {
        const some = out.slice(i, i + 200)
        tracked.current = markSending(tracked.current, some)
        await write({ track: tracked.current })
        await server.push(some)
        if (!still()) return
        tracked.current = markSent(tracked.current, some)
        await write({ track: tracked.current })
      }
      await setAccount({ lastSync: Date.now() })
      show({ error: '' })
    } catch (e) {
      if (e instanceof SignedOut && account.current) await setAccount({ auth: undefined })
      show({ error: e instanceof Error ? e.message : String(e) })
    } finally {
      running.current = false
      show({ busy: false })
      if (stale.current) reload.current()
    }
  }, [write, show])
  /** Only one open tab syncs at a time, because each sign-in token can be renewed only once. */
  const syncNow = useCallback(async () => {
    if (!account.current?.auth) return
    if (navigator.locks) await navigator.locks.request('work-journal-sync', { ifAvailable: true }, async (lock) => { if (lock) await runSync() })
    else await runSync()
  }, [runSync])

  // Sync a moment after a change, when the app opens or comes back, when signal returns, and every minute.
  const signedIn = !!info.account?.auth
  useEffect(() => {
    if (!signedIn) return
    const soon = () => document.visibilityState === 'visible' && void syncNow()
    soon()
    const timer = setInterval(soon, 60000)
    window.addEventListener('online', soon)
    document.addEventListener('visibilitychange', soon)
    return () => {
      clearInterval(timer)
      window.removeEventListener('online', soon)
      document.removeEventListener('visibilitychange', soon)
    }
  }, [signedIn, syncNow])
  useEffect(() => {
    if (!signedIn || !info.waiting) return
    const timer = setTimeout(() => void syncNow(), 2000)
    return () => clearTimeout(timer)
  }, [signedIn, info.waiting, data, syncNow])

  useEffect(() => {
    const first = starter(today())
    db.load().then(
      ({ track: t, account: a, ...saved }) => {
        if (t) tracked.current = t
        account.current = a ?? null
        latest.current = { ...first, ...saved }
        setData(latest.current)
        show()
        // Starter data carries no change time, so anything from another device wins over it.
        if (!saved.habits) void write({ ...first, track: tracked.current })
        else if (!saved.lists) {
          // First run since lists were added. The older version skipped other devices' lists, so pull everything once more.
          if (account.current) account.current = { ...account.current, cursor: undefined }
          void write({ lists: first.lists, entries: first.entries, account: account.current })
        }
        navigator.storage?.persist?.().catch(() => {})
      },
      () => {
        latest.current = first
        setData(first)
        setNotSaved(true)
      },
    )
  }, [write, show])

  // Another tab saved something: take it in, unless this tab is mid-sync or changes something meanwhile.
  useEffect(() => {
    reload.current = () => {
      stale.current = running.current
      if (running.current) return
      const at = commits.current
      db.load().then(({ track: t, account: a, ...saved }) => {
        if (!saved.habits) return
        if (running.current || commits.current !== at) return reload.current()
        tracked.current = t ?? tracked.current
        account.current = a ?? null
        latest.current = { ...latest.current!, ...saved }
        setData(latest.current)
        show()
      }, () => {})
    }
    return db.onOtherTab(() => reload.current())
  }, [show])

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
    const change = (key: ListKey, fn: (v: { id: string }[]) => { id: string }[]) => commit({ [key]: fn(latest.current![key]) } as Partial<Data>)
    return {
      data, now, date, setDate, tab, list, setList, edit, setEdit, toast, notSaved, update, sync: info, syncNow,
      startSync: async (url, key, email, password) => {
        const next = await signIn(checkProject(url, key), email.trim(), password)
        const was = account.current
        if (was?.url !== next.url || was.email !== next.email) tracked.current = { ...tracked.current, seen: {} }
        account.current = next
        tracked.current = allDirty(tracked.current, latest.current!)
        await write({ account: next, track: tracked.current })
        show({ error: '' })
      },
      stopSync: () => {
        const { url, key, email } = account.current!
        account.current = { url, key, email }
        void write({ account: account.current })
        show({ error: '' })
      },
      setTab: (t) => {
        setTabState(t)
        window.scrollTo(0, 0)
      },
      put: (key, id, values) => change(key, (v) => (id ? v.map((r) => (r.id === id ? { ...r, ...values } : r)) : [...v, { id: newId(), ...values }])),
      remove: (key, id, label) => {
        const at = latest.current![key].findIndex((r) => r.id === id)
        if (at < 0) return
        const gone = latest.current![key][at]
        const inside = key === 'lists' ? latest.current!.entries.filter((e) => e.list === id) : []
        const rest = latest.current![key].filter((r) => r.id !== id)
        commit({ [key]: rest, ...(inside.length && { entries: latest.current!.entries.filter((e) => e.list !== id) }) } as Partial<Data>)
        setToast({
          text: `Deleted “${label}”`,
          undo: () => {
            const v = latest.current![key]
            commit({ [key]: [...v.slice(0, at), gone, ...v.slice(at)], ...(inside.length && { entries: [...inside, ...latest.current!.entries] }) } as Partial<Data>)
            setToast(null)
          },
        })
      },
      clearDone: (gone) => {
        const ids = new Set(gone.map((e) => e.id))
        update('entries', (v) => v.filter((e) => !ids.has(e.id)))
        setToast({
          text: `Cleared ${gone.length} done`,
          undo: () => {
            update('entries', (v) => [...gone, ...v])
            setToast(null)
          },
        })
      },
      replaceAll: (d) => {
        commit(d)
        setToast(null)
      },
    }
  }, [data, now, date, tab, list, edit, toast, notSaved, info, commit, write, show, syncNow])

  return store && <Ctx.Provider value={store}>{children}</Ctx.Provider>
}
