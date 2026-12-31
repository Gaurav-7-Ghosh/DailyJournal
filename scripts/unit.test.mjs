import assert from 'node:assert/strict'
import { test } from 'node:test'
import { addDays, daysIn, monday, shiftMonth, short, streak, weekday, weekTitle, clock, addMonths } from '../src/dates.ts'
import { backupText, readBackup, starter, validRecord } from '../src/data.ts'
import { allDirty, applyRows, flatten, markSending, markSent, toRows, track, unflatten } from '../src/records.ts'
import { checkProject } from '../src/sync.ts'
import { contrast, ROLES, theme, THEMES } from '../src/theme.ts'

test('dates', () => {
  assert.equal(weekday('2027-01-01'), 4) // a Friday
  assert.equal(monday('2027-01-03'), '2026-12-28')
  assert.equal(addDays('2026-12-31', 1), '2027-01-01')
  assert.equal(daysIn('2028-02').length, 29)
  assert.equal(shiftMonth('2027-01-31', 1), '2027-02-28')
  assert.equal(addMonths('2027-01', -1), '2026-12')
  assert.equal(short('2027-01-06', '2027-01-20'), 'Wed 6')
  assert.equal(short('2027-01-06', '2027-02-20'), 'Wed 6 Jan')
  assert.equal(weekTitle('2027-01-01'), '28 Dec to 3 Jan')
  assert.deepEqual(['00:05', '12:00', '16:30'].map(clock), ['12:05 am', '12:00 pm', '4:30 pm'])
})

test('streaks', () => {
  assert.equal(streak([], '2027-01-02'), 0)
  assert.equal(streak(['2026-12-31', '2027-01-01'], '2027-01-02'), 2) // today not ticked yet
  assert.equal(streak(['2026-12-30', '2027-01-01', '2027-01-02'], '2027-01-02'), 2)
  assert.equal(streak(['2026-12-30'], '2027-01-02'), 0)
})

test('text stays readable on any colours', () => {
  let seed = 7
  const random = () => '#' + ((seed = (seed * 48271) % 2147483647) % 16777216).toString(16).padStart(6, '0')
  const sets = THEMES.map((t) => t.colors)
  for (let i = 0; i < 2000; i++) sets.push(Object.fromEntries(ROLES.map((r) => [r.key, random()])))
  for (const colors of sets) {
    const t = theme(colors)
    for (const [text, bg] of [['ink', 'page'], ['muted', 'page'], ['doneText', 'page'], ['eventText', 'page'], ['planText', 'page'], ['workText', 'page'], ['onBtn', 'btn'], ['onHead', 'head'], ['onHead', 'headCell'], ['panelInk', 'panel'], ['panelMuted', 'panel'], ['onIowe', 'iowe'], ['onThem', 'them']])
      assert.ok(contrast(t[text], t[bg]) >= 4.5, `${text} on ${bg}: ${t[text]} on ${t[bg]}`)
  }
})

// Two devices and a server that keeps the newest row, as the SQL in docs/SYNC.md does.
function world() {
  const rows = new Map()
  let clock = 1000
  const device = (day) => {
    const d = { data: starter(day), t: { times: {}, dirty: {}, seen: {} } }
    d.change = (part) => {
      const after = { ...d.data, ...part }
      d.t = track(d.t, d.data, after, ++clock)
      d.data = after
    }
    d.signIn = () => (d.t = allDirty(d.t, d.data))
    d.sync = (answerLost = false) => {
      const got = applyRows(d.t, d.data, [...rows.values()], ++clock, validRecord)
      d.t = got.track
      d.data = got.data
      const out = toRows(d.t, d.data)
      d.t = markSending(d.t, out)
      for (const r of out) {
        const old = rows.get(r.store + '/' + r.id)
        if (!old || r.modified >= old.modified) rows.set(r.store + '/' + r.id, structuredClone(r))
      }
      if (!answerLost) d.t = markSent(d.t, out)
    }
    return d
  }
  return { rows, device }
}
const sorted = (d) => [...flatten(d)].map(([k, v]) => k + JSON.stringify(v)).sort()
const item = (id, text) => ({ id, text, cat: 'infra', person: '', date: '2027-01-06' })
const tick = (d, id, day) => d.change({ habits: d.data.habits.map((h) => (h.id === id ? { ...h, done: [...h.done, day] } : h)) })

test('records go apart and back together', () => {
  const d = { ...starter('2027-01-06'), items: [item('a', 'x')], notes: { '2027-01-06': 'hi' }, entries: [{ id: 'e', text: 'Milk', list: 'groceries' }] }
  d.habits[0].done = ['2027-01-05', '2027-01-06']
  assert.deepEqual(unflatten(flatten(d)), d)
  assert.deepEqual(readBackup(backupText(d)), d)
})

test('backups from before lists still restore', () => {
  const { lists, entries, ...old } = starter('2027-01-06')
  assert.deepEqual(readBackup(JSON.stringify({ app: 'work-journal', version: 1, data: old })), { ...old, lists, entries })
  assert.throws(() => readBackup(JSON.stringify({ app: 'work-journal', version: 2, data: old })))
})

test('a fresh device takes over what the first one has, deletions included', () => {
  const { device } = world()
  const phone = device('2027-01-06')
  phone.change({ items: [item('a', 'Phone item')], habits: phone.data.habits.filter((h) => h.id !== 'theory') })
  phone.signIn()
  phone.sync()
  const mac = device('2027-01-09')
  mac.signIn()
  mac.sync()
  assert.deepEqual(sorted(mac.data), sorted(phone.data))
  assert.equal(mac.data.habits.length, 2)
})

test('offline edits on two devices are merged', () => {
  const { device } = world()
  const [a, b] = [device('2027-01-06'), device('2027-01-06')]
  for (const d of [a, b, a]) { d.signIn(); d.sync() }
  a.change({ items: [item('a', 'From A')] })
  b.change({ items: [item('b', 'From B')] })
  tick(a, 'theory', '2027-01-05')
  tick(b, 'theory', '2027-01-06')
  a.change({ notes: { '2027-01-06': 'Written on A' } })
  b.change({ notes: { '2027-01-06': 'Written on B' } })
  for (const d of [a, b, a, b]) d.sync()
  assert.deepEqual(sorted(a.data), sorted(b.data))
  assert.equal(a.data.items.length, 2)
  assert.equal(a.data.habits.find((h) => h.id === 'theory').done.length, 2)
  assert.equal(a.data.notes['2027-01-06'], 'Written on A\n\nWritten on B')
})

test('a journal day is not doubled while one device keeps typing', () => {
  const { device } = world()
  const [a, b] = [device('2027-01-06'), device('2027-01-06')]
  a.signIn()
  a.change({ notes: { '2027-01-06': 'Hello wrold' } })
  a.sync(true) // sent, but the answer was lost
  a.change({ notes: { '2027-01-06': 'Hello world' } })
  a.sync()
  a.change({ notes: { '2027-01-06': 'Hello, world' } })
  a.sync()
  b.signIn()
  b.sync()
  assert.equal(a.data.notes['2027-01-06'], 'Hello, world')
  assert.equal(b.data.notes['2027-01-06'], 'Hello, world')
})

test('devices always end up the same', () => {
  let seed = 11
  const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n
  for (let round = 0; round < 60; round++) {
    const { device } = world()
    const all = [device('2027-01-01'), device('2027-01-02'), device('2027-01-03')]
    all.forEach((d) => d.signIn())
    for (let i = 0; i < 40; i++) {
      const d = all[rnd(3)]
      const id = 'i' + rnd(4)
      const others = d.data.items.filter((x) => x.id !== id)
      const what = rnd(5)
      if (what === 0) d.sync(rnd(4) === 0)
      else if (what === 1) d.change({ items: others })
      else if (what === 2) d.change({ items: [...others, item(id, 't' + i)] })
      else if (what === 3) d.change({ notes: { '2027-01-06': 'n' + i } })
      else d.change({ habits: d.data.habits.map((h) => ({ ...h, done: h.done.length ? [] : ['2027-01-0' + (1 + rnd(6))] })) })
    }
    for (let k = 0; k < 3; k++) all.forEach((d) => d.sync())
    assert.deepEqual(sorted(all[1].data), sorted(all[0].data))
    assert.deepEqual(sorted(all[2].data), sorted(all[0].data))
  }
})

test('broken rows and secret keys are refused', () => {
  assert.equal(validRecord('items', 'a', { id: 'a', text: 5 }), false)
  assert.equal(validRecord('__proto__', 'a', {}), false)
  assert.equal(validRecord('items', 'a', undefined), true)
  const jwt = (role) => 'x.' + btoa(JSON.stringify({ role })) + '.y'
  assert.throws(() => checkProject('https://a.supabase.co', 'sb_secret_abc'), /secret key/)
  assert.throws(() => checkProject('https://a.supabase.co', jwt('service_role')), /secret key/)
  assert.throws(() => checkProject('http://a.supabase.co', 'k'), /https/)
  assert.deepEqual(checkProject(' https://a.supabase.co/ ', jwt('anon')).url, 'https://a.supabase.co')
})
