import assert from 'node:assert/strict'
import { test } from 'node:test'
import { addDays, daysIn, monday, shiftMonth, short, streak, weekday, weekTitle, clock, addMonths } from '../src/dates.ts'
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
