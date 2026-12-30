import { useState } from 'react'
import { addDays, addMonths, dayNum, daysIn, monday, monthName, monthOf, short, streak, weekday, weekOf, weekTitle } from '../dates'
import { useStore } from '../store'
import { DayHeads, Empty, Icon, Pager, Segments } from '../ui'

export function Habits() {
  const { data, now, update, setEdit } = useStore()
  const [view, setView] = useState<'Week' | 'Month'>('Week')
  const [at, setAt] = useState(now) // any day in the week or month shown
  const week = view === 'Week'
  const days = week ? weekOf(at) : daysIn(monthOf(at))
  const step = (n: number) => setAt(week ? addDays(monday(at), 7 * n) : addMonths(monthOf(at), n) + '-01')
  const blanks = week ? 0 : weekday(days[0])

  const toggle = (id: string, d: string) =>
    update('habits', (all) => all.map((h) => (h.id === id ? { ...h, done: h.done.includes(d) ? h.done.filter((x) => x !== d) : [...h.done, d] } : h)))

  return (
    <section>
      <div className="titlebar">
        <div>
          <h2>Habits</h2>
          <p className="sub">{data.habits.filter((h) => h.done.includes(now)).length} of {data.habits.length} done today</p>
        </div>
        <button type="button" className="btn" onClick={() => setEdit({ kind: 'habits' })}>Add</button>
      </div>
      <Segments label="View" options={['Week', 'Month'] as const} value={view} onPick={(v) => { setView(v); setAt(now) }} />
      <Pager unit={week ? 'week' : 'month'} title={week ? weekTitle(at) : monthName(monthOf(at))} onPrev={() => step(-1)} onNext={days[days.length - 1] < now ? () => step(1) : undefined} />
      <DayHeads />
      <div className="habits">
        {data.habits.map((h) => {
          const did = new Set(h.done)
          const run = streak(h.done, now)
          const start = h.done.reduce((a, b) => (b < a ? b : a), h.created)
          const counted = days.filter((d) => d <= now && d >= start)
          const sofar = days[days.length - 1] > now ? ' so far' : ''
          return (
            <div key={h.id} className="habit">
              <div className="habitname">
                <h3><button type="button" aria-label={'Edit ' + h.name} onClick={() => setEdit({ kind: 'habits', id: h.id })}>{h.name}</button></h3>
                <span>{run ? `${run} ${run === 1 ? 'day' : 'days'} in a row` : 'Start today'}</span>
              </div>
              <div className="seven cells">
                {Array.from({ length: blanks }, (_, i) => <span key={i} />)}
                {days.map((d) => (
                  <button key={d} type="button" className={d === now ? 'now' : ''} disabled={d > now} aria-pressed={did.has(d)} aria-label={`${h.name}, ${short(d, '')}`} onClick={() => toggle(h.id, d)}>
                    {did.has(d) ? <Icon name="check" /> : dayNum(d)}
                  </button>
                ))}
              </div>
              <p className="sub">{counted.length ? `${counted.filter((d) => did.has(d)).length} of ${counted.length} ${counted.length === 1 ? 'day' : 'days'}${sofar}` : 'Not started yet'}</p>
            </div>
          )
        })}
        {!data.habits.length && <Empty>No habits yet. Press Add to track something daily.</Empty>}
      </div>
    </section>
  )
}
