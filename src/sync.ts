// Talks to the person's own Supabase project over fetch: sign-in, and one table of records. See docs/SYNC.md.
import type { Row } from './records'

export interface Account {
  url: string
  key: string
  email?: string
  auth?: { access: string; refresh: string; expires: number; userId: string }
  /** Server time of the newest row pulled so far. */
  cursor?: string
  lastSync?: number
}
export class SyncError extends Error {}
export class SignedOut extends SyncError {}
export class Offline extends SyncError {}

/** Rows share the table with other apps in the same project, so ours are prefixed. */
const PREFIX = 'journal.'
const PAGE = 500

/** Checks the project address and key, and says what is wrong in plain words. */
export function checkProject(url: string, key: string): { url: string; key: string } {
  let u: URL
  try {
    u = new URL(url.trim())
  } catch {
    throw new SyncError('The project URL should look like https://xxxx.supabase.co')
  }
  if (u.protocol !== 'https:' && u.hostname !== 'localhost') throw new SyncError('The project URL should start with https://')
  const k = key.trim()
  let role = ''
  try {
    role = JSON.parse(atob(k.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role
  } catch {
    /* new-style keys are not JWTs */
  }
  if (k.startsWith('sb_secret_') || role === 'service_role') throw new SyncError('That is the secret key, which must never go in an app. Use the publishable key instead.')
  return { url: u.origin, key: k }
}

async function send(a: Account, path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers)
  headers.set('apikey', a.key)
  if (init.body) headers.set('Content-Type', 'application/json')
  try {
    return await fetch(a.url + path, { ...init, headers })
  } catch {
    throw new Offline(navigator.onLine ? 'Couldn’t reach your Supabase project. Check the project URL, and that the project isn’t paused.' : 'Offline. Changes will sync when you have signal.')
  }
}

async function problem(res: Response): Promise<string> {
  const j = await res.json().catch(() => ({}))
  if (j.code === 'PGRST205' || j.code === '42P01') return 'Your Supabase project doesn’t have the records table yet. Run the setup script first.'
  return String(j.error_description ?? j.msg ?? j.message ?? j.error ?? (res.statusText || 'Supabase answered with error ' + res.status))
}

async function token(a: Account, grant: 'password' | 'refresh_token', body: object): Promise<Account> {
  const res = await send(a, '/auth/v1/token?grant_type=' + grant, { method: 'POST', body: JSON.stringify(body) })
  if (!res.ok) {
    if (grant === 'refresh_token' && res.status >= 400 && res.status < 500 && res.status !== 429) throw new SignedOut('Signed out. Sign in again to keep syncing.')
    throw new SyncError(await problem(res))
  }
  const j = await res.json()
  return { ...a, email: j.user.email ?? a.email, auth: { access: j.access_token, refresh: j.refresh_token, expires: Date.now() + j.expires_in * 1000, userId: j.user.id } }
}

export const signIn = (a: Account, email: string, password: string) => token({ ...a, email }, 'password', { email, password })

/** A signed-in connection. `onAuth` must store renewed tokens at once: each refresh token works only once. */
export function connect(start: Account, onAuth: (a: Account) => Promise<void>) {
  let a = start
  const renew = async () => {
    if (!a.auth) throw new SignedOut('Signed out. Sign in again to keep syncing.')
    a = await token(a, 'refresh_token', { refresh_token: a.auth.refresh })
    await onAuth(a)
  }
  const call = async (path: string, init: RequestInit = {}) => {
    if (!a.auth || a.auth.expires - 60000 < Date.now()) await renew()
    const go = () => send(a, path, { ...init, headers: { ...init.headers, Authorization: 'Bearer ' + a.auth!.access } })
    let res = await go()
    if (res.status === 401) {
      await renew()
      res = await go()
    }
    if (!res.ok) throw new SyncError(await problem(res))
    return res
  }
  return {
    /** Everything changed since the cursor. It looks back a minute, as rows saved at the same moment can appear out of order. */
    async pull(): Promise<{ rows: Row[]; cursor?: string }> {
      const rows: Row[] = []
      let cursor = a.cursor
      let from = cursor && new Date(Date.parse(cursor) - 60000).toISOString()
      for (;;) {
        const q = new URLSearchParams({ select: 'store,id,data,deleted,modified,synced_at', store: `like.${PREFIX}*`, order: 'synced_at.asc,store.asc,id.asc', limit: String(PAGE) })
        if (from) q.set('synced_at', 'gte.' + from)
        const page = (await (await call('/rest/v1/records?' + q)).json()) as Row[]
        rows.push(...page.map((r) => ({ ...r, store: r.store.slice(PREFIX.length) })))
        const last = page[page.length - 1]?.synced_at
        if (last) cursor = last
        if (page.length < PAGE || last === from) return { rows, cursor }
        from = last
      }
    },
    async push(rows: Row[]): Promise<void> {
      await call('/rest/v1/records?on_conflict=user_id,store,id', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify(rows.map((r) => ({ ...r, store: PREFIX + r.store, user_id: a.auth!.userId }))),
      })
    },
  }
}
