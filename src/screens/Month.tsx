import { useState } from 'react'
import { clock, dayNum, DAYS, daysIn, monthName, monthOf, shiftMonth, short, weekday } from '../dates'
import { useStore } from '../store'
import { MISC, type Edit } from '../types'
import { DayHeads, Empty, Icon, Pager } from '../ui'

type Kind = 'Event' | 'Plan' | 'Work'
interface Entry { id: string; date: string; kind: Kind; text: string; sub: string; order: string; edit: Edit }

export function Month() {
  const { data, date, now, setDate, setEdit, put } = useStore()
  const [show, setShow] = useState<'' | Kind>('')
  const month = monthOf(date)
  const days = daysIn(month)
  const all: Entry[] = [
    ...data.events.map((e): Entry => ({ id: e.id, date: e.date, kind: e.kind, text: e.text, sub: e.kind + (e.time ? ', ' + clock(e.time) : ''), order: e.time || 'y', edit: { kind: 'events', id: e.id } })),
    ...data.items.filter((i) => !i.done).map((i): Entry => {
      // Errands aren't work, so they go with the plans.
      if (i.cat === MISC) return { id: i.id, date: i.date, kind: 'Plan', text: i.text, sub: 'Miscellaneous', order: 'z', edit: { kind: 'items', id: i.id } }
      const who = data.people.find((p) => p.id === i.person)?.name
      return { id: i.id, date: i.date, kind: 'Work', text: i.text, sub: [data.cats.find((c) => c.id === i.cat)?.name ?? 'Work', who && 'with ' + who].filter(Boolean).join(', '), order: 'z', edit: { kind: 'items', id: i.id } }
    }),
  ].filter((e) => monthOf(e.date) === month)
  const marks = new Set(all.map((e) => e.date + e.kind))
  const list = all.filter((e) => e.date >= date && (!show || e.kind === show)).sort((a, b) => a.date.localeCompare(b.date) || a.order.localeCompare(b.order))
  const goals = data.goals.filter((g) => g.month === month)
  const kinds: Kind[] = ['Event', 'Plan', 'Work']
  return (
    <>
      <section>
        <Pager unit="month" title={monthName(month)} onPrev={() => setDate(shiftMonth(date, -1))} onNext={() => setDate(shiftMonth(date, 1))} />
        <DayHeads />
        <div className="seven calendar">
          {Array.from({ length: weekday(days[0]) }, (_, i) => <span key={i} />)}
          {days.map((d) => {
            const has = kinds.filter((k) => marks.has(d + k))
            return (
              <button key={d} type="button" className={d === now ? 'now' : ''} aria-pressed={d === date} aria-label={[short(d, ''), ...has].join(', ')} onClick={() => setDate(d)}>
                {dayNum(d)}
                <span className="marks">{has.map((k) => <i key={k} className={k} />)}</span>
              </button>
            )
          })}
        </div>
        <p className="legend">{kinds.map((k) => <span key={k}><i className={k} />{k}</span>)}</p>
      </section>
      <section>
        <div className="bar">
          <select aria-label="Show" value={show} onChange={(e) => setShow(e.target.value as '' | Kind)}>
            <option value="">Events, plans and work</option>
            <option value="Event">Events only</option>
            <option value="Plan">Plans only</option>
            <option value="Work">Work only</option>
          </select>
          <button type="button" className="btn" onClick={() => setEdit({ kind: 'events' })}>Add</button>
        </div>
        <h2 className="ruled">From {short(date, date)}</h2>
        {list.map((e) => (
          <button key={e.id} type="button" className="coming" onClick={() => setEdit(e.edit)}>
            <span className="when">{DAYS[weekday(e.date)].slice(0, 3)}<b>{dayNum(e.date)}</b></span>
            <span><span className="text">{e.text}</span><span className={'sub ' + e.kind}>{e.sub}</span></span>
          </button>
        ))}
        {!list.length && <Empty>Nothing more this month.</Empty>}
      </section>
      <section>
        <div className="titlebar">
          <h2>Goals for {monthName(month).split(' ')[0]}</h2>
          <button type="button" className="btn" aria-label="Add goal" onClick={() => setEdit({ kind: 'goals' })}>Add</button>
        </div>
        {goals.map((g) => (
          <div key={g.id} className="goal">
            <button type="button" className="rowtext" aria-label={'Edit ' + g.text} onClick={() => setEdit({ kind: 'goals', id: g.id })}><span className="text">{g.text}</span><span className="sub">{g.steps} of {g.total} steps</span></button>
            <button type="button" className="square" aria-label={'One step back on ' + g.text} disabled={g.steps < 1} onClick={() => put('goals', g.id, { steps: g.steps - 1 })}><Icon name="minus" /></button>
            <button type="button" className="square" aria-label={'One step done on ' + g.text} disabled={g.steps >= g.total} onClick={() => put('goals', g.id, { steps: g.steps + 1 })}><Icon name="plus" /></button>
            <div className="bars" aria-hidden="true">{Array.from({ length: g.total }, (_, i) => <i key={i} className={i < g.steps ? 'full' : ''} />)}</div>
          </div>
        ))}
        {!goals.length && <Empty>No goals for this month yet.</Empty>}
      </section>
    </>
  )
}
