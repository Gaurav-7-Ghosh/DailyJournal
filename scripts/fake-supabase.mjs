// An in-memory stand-in for the parts of Supabase that sync uses, so the smoke test needs no internet.
// Like the SQL in docs/SYNC.md: rows belong to a user, and an older change never replaces a newer one.
import { createServer } from 'node:http'

export function startFakeSupabase(port, users) {
  const rows = new Map()
  const access = new Map()
  const refresh = new Map()
  let n = 0
  const issue = (email) => {
    const j = { access_token: 'a' + ++n, refresh_token: 'r' + n, expires_in: 3600, user: { id: 'u-' + email, email } }
    access.set(j.access_token, email)
    refresh.set(j.refresh_token, email)
    return j
  }
  const server = createServer(async (req, res) => {
    const send = (status, body) => {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'apikey,authorization,content-type,prefer', 'Access-Control-Allow-Methods': 'GET,POST' })
      res.end(body === undefined ? '' : JSON.stringify(body))
    }
    if (req.method === 'OPTIONS') return send(204)
    let text = ''
    for await (const c of req) text += c
    const url = new URL(req.url, 'http://x')
    const q = url.searchParams
    if (!req.headers.apikey) return send(401, { message: 'No API key found in request' })
    if (url.pathname === '/auth/v1/token') {
      const b = JSON.parse(text)
      if (q.get('grant_type') === 'password') return users[b.email] === b.password ? send(200, issue(b.email)) : send(400, { msg: 'Invalid login credentials' })
      const email = refresh.get(b.refresh_token)
      refresh.delete(b.refresh_token) // works once
      return email ? send(200, issue(email)) : send(400, { msg: 'Invalid Refresh Token: Already Used' })
    }
    const email = access.get((req.headers.authorization ?? '').replace('Bearer ', ''))
    if (!email) return send(401, { message: 'JWT expired' })
    const uid = 'u-' + email
    if (req.method === 'POST') {
      for (const r of JSON.parse(text)) {
        if (r.user_id !== uid) return send(403, { message: 'new row violates row-level security policy' })
        const k = [uid, r.store, r.id].join('/')
        const old = rows.get(k)
        if (!old || r.modified >= old.modified) rows.set(k, { ...r, synced_at: new Date(Date.UTC(2027, 0, 1) + ++n * 40).toISOString() })
      }
      return send(201)
    }
    const from = q.get('synced_at')?.replace('gte.', '') ?? ''
    const prefix = q.get('store').replace('like.', '').replace('*', '')
    const list = [...rows.values()].filter((r) => r.user_id === uid && r.store.startsWith(prefix) && r.synced_at >= from)
    send(200, list.sort((a, b) => a.synced_at.localeCompare(b.synced_at)).slice(0, Number(q.get('limit'))))
  })
  server.listen(port)
  return { rows, close: () => server.close(), expire: () => access.clear() }
}
