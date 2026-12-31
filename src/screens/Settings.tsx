import { useRef, useState, type FormEvent } from 'react'
import { backupText, readBackup } from '../data'
import { useStore } from '../store'
import { DEFAULTS, on, ROLES, SWATCHES, THEMES, type Role } from '../theme'
import type { Data } from '../types'
import { Icon } from '../ui'

export function Settings() {
  return (
    <>
      <Names kind="people" title="Team members" add="Add team member" none="Add the people you work with to assign items and see who to talk to." />
      <Names kind="cats" title="Categories" add="Add category" none="Add a category to sort your work items." />
      <Colours />
      <Sync />
      <Backup />
      <p className="sub">Work journal {__APP_VERSION__}</p>
    </>
  )
}

function Names(p: { kind: 'people' | 'cats'; title: string; add: string; none: string }) {
  const { data, setEdit } = useStore()
  return (
    <section>
      <div className="titlebar">
        <h2>{p.title}</h2>
        <button type="button" className="btn" aria-label={p.add} onClick={() => setEdit({ kind: p.kind })}>Add</button>
      </div>
      <div className="names">
        {data[p.kind].map((n) => <button key={n.id} type="button" className="plain" aria-label={'Edit ' + n.name} onClick={() => setEdit({ kind: p.kind, id: n.id })}>{n.name}</button>)}
      </div>
      {!data[p.kind].length && <p className="empty">{p.none}</p>}
    </section>
  )
}

function Colours() {
  const { data, update } = useStore()
  const [open, setOpen] = useState<Role | null>(null)
  const now = { ...DEFAULTS, ...data.colors }
  const set = (key: Role, c: string) => update('colors', (all) => ({ ...all, [key]: c.toUpperCase() }))
  return (
    <section>
      <div className="titlebar">
        <h2>Colours</h2>
        <button type="button" className="plain" onClick={() => update('colors', () => ({}))}>Reset</button>
      </div>
      <div className="themes" role="group" aria-label="Ready-made themes">
        {THEMES.map((t) => {
          const c = { ...DEFAULTS, ...t.colors }
          return (
            <button key={t.name} type="button" aria-pressed={ROLES.every((r) => c[r.key] === now[r.key])} onClick={() => update('colors', () => t.colors)}>
              <span aria-hidden="true" style={{ background: c.page, borderTopColor: c.head }}><i style={{ background: c.iowe }} /><i style={{ background: c.done }} /></span>
              {t.name}
            </button>
          )
        })}
      </div>
      <div className="roles">
        {ROLES.map((r) => (
          <div key={r.key}>
            <button type="button" className="role" aria-expanded={open === r.key} onClick={() => setOpen(open === r.key ? null : r.key)}>
              <span><span className="text">{r.name}</span><span className="sub">{r.about}</span></span>
              <i aria-hidden="true" style={{ background: now[r.key] }} />
            </button>
            {open === r.key && (
              <div className="picker">
                <div className="seven">
                  {SWATCHES.map(([c, name]) => (
                    <button key={c} type="button" aria-label={`${r.name}: ${name}`} aria-pressed={c === now[r.key]} style={{ background: c, color: on(c) }} onClick={() => set(r.key, c)}>
                      {c === now[r.key] && <Icon name="check" />}
                    </button>
                  ))}
                </div>
                <label className="custom">Any other colour<input type="color" value={now[r.key].toLowerCase()} onChange={(e) => set(r.key, e.target.value)} /></label>
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  )
}

function Sync() {
  const { sync, syncNow, startSync, stopSync } = useStore()
  const a = sync.account
  const [f, setF] = useState({ url: a?.url ?? '', key: a?.key ?? '', email: a?.email ?? '', password: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await startSync(f.url, f.key, f.email, f.password)
      setF({ ...f, password: '' })
    } catch (err) {
      setError((err as Error).message)
    }
    setBusy(false)
  }
  const field = (key: keyof typeof f, label: string, type: string, extra: object) => (
    <label className="field"><span>{label}</span><input type={type} value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })} required autoCapitalize="none" autoCorrect="off" spellCheck={false} {...extra} /></label>
  )
  if (a?.auth)
    return (
      <section>
        <h2>Sync</h2>
        <p role="status">Signed in as {a.email}. {sync.busy ? 'Syncing now.' : a.lastSync ? `Last synced ${new Date(a.lastSync).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}.` : 'Not synced yet.'}{!sync.busy && sync.waiting > 0 && ` ${sync.waiting} ${sync.waiting === 1 ? 'change' : 'changes'} waiting to send.`}</p>
        {sync.error && <p role="alert" className="error">{sync.error}</p>}
        <div className="bar">
          <button type="button" className="btn" disabled={sync.busy} onClick={syncNow}>Sync now</button>
          <button type="button" className="plain" onClick={stopSync}>Sign out</button>
        </div>
      </section>
    )
  return (
    <section>
      <h2>Sync</h2>
      <p>Optional. Keeps your devices in step and gives you a copy outside this phone, in your own free Supabase project. <a href="https://github.com/Gaurav-7-Ghosh/DailyJournal/blob/main/docs/SYNC.md" target="_blank" rel="noreferrer">Setup steps</a></p>
      {sync.error && <p role="alert" className="error">{sync.error}</p>}
      <form className="syncform" onSubmit={submit}>
        {field('url', 'Project URL', 'url', { placeholder: 'https://xxxx.supabase.co', autoComplete: 'off' })}
        {field('key', 'Publishable key', 'text', { placeholder: 'sb_publishable_…', autoComplete: 'off' })}
        {field('email', 'Email', 'email', { autoComplete: 'username' })}
        {field('password', 'Password', 'password', { autoComplete: 'current-password' })}
        {error && <p role="alert" className="error">{error}</p>}
        <button type="submit" className="btn" disabled={busy}>{busy ? 'Signing in…' : 'Sign in and sync'}</button>
      </form>
    </section>
  )
}

function Backup() {
  const { data, now, replaceAll, sync } = useStore()
  const input = useRef<HTMLInputElement>(null)
  const [found, setFound] = useState<Data | null>(null)
  const [message, setMessage] = useState('')

  async function save() {
    const file = new File([backupText(data)], `work-journal-${now}.json`, { type: 'application/json' })
    // On iPhone the share sheet offers Save to Files; elsewhere the file downloads.
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] })
        return
      } catch (e) {
        if ((e as Error).name === 'AbortError') return
      }
    }
    const a = document.createElement('a')
    a.href = URL.createObjectURL(file)
    a.download = file.name
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 60000)
  }
  async function read(file: File | undefined) {
    if (!file) return
    setMessage('')
    setFound(null)
    try {
      setFound(readBackup(await file.text()))
    } catch {
      setMessage('That file isn’t a work journal backup, or it is damaged. Nothing was changed.')
    }
    input.current!.value = ''
  }
  return (
    <section>
      <h2>Backup</h2>
      <p>{sync.account?.auth ? 'Your entries are on this device and in your Supabase project.' : 'Everything is kept only on this device.'} Save a backup now and then, and before you clear Safari’s data or change phones.</p>
      <div className="bar">
        <button type="button" className="btn" onClick={save}>Save a backup</button>
        <button type="button" className="plain" onClick={() => input.current!.click()}>Restore</button>
        <input ref={input} type="file" accept=".json,application/json" aria-label="Backup file" hidden onChange={(e) => read(e.target.files?.[0])} />
      </div>
      {found && (
        <div className="confirm" role="alert">
          <p>This backup has {found.items.length} work items, {found.team.length} team items, {found.habits.length} habits, {found.entries.length} list items and {Object.keys(found.notes).length} journal days. Restoring it replaces everything in the app now{sync.account?.auth ? ', on all your synced devices' : ''}.</p>
          <div className="bar">
            <button type="button" className="btn" onClick={() => { replaceAll(found); setFound(null); setMessage('Backup restored.') }}>Replace everything</button>
            <button type="button" className="plain" onClick={() => setFound(null)}>Cancel</button>
          </div>
        </div>
      )}
      {message && <p role="status">{message}</p>}
    </section>
  )
}
