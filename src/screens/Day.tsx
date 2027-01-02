import { useState } from 'react'
import { short, weekday } from '../dates'
import { useStore } from '../store'
import { MISC, type Item } from '../types'
import { Empty, Icon, QuickAdd, TickRow } from '../ui'

export function DayScreen() {
  const { data, date, now, put, setEdit, setTab, setList } = useStore()
  const [cat, setCat] = useState('')
  const filter = data.cats.some((c) => c.id === cat) ? cat : ''
  const shown = data.items.filter((i) => !filter || i.cat === filter)
  // Unfinished work carries over until it is ticked off.
  const open = shown.filter((i) => !i.done && i.date <= date).sort((a, b) => a.date.localeCompare(b.date))
  const pending = open.filter((i) => i.cat !== MISC)
  const misc = open.filter((i) => i.cat === MISC)
  const finished = shown.filter((i) => i.done === date)
  // Lists that get done on this weekday, while something is still open on them.
  const lists = data.lists
    .filter((l) => l.day === weekday(date) && date >= now)
    .map((l) => ({ ...l, left: data.entries.filter((e) => e.list === l.id && !e.done).length }))
    .filter((l) => l.left)
  const row = (i: Item) => {
    const who = data.people.find((p) => p.id === i.person)?.name
    const parts = [i.cat === MISC ? i.done && 'Miscellaneous' : (data.cats.find((c) => c.id === i.cat)?.name ?? 'No category'), who && 'with ' + who, !i.done && i.date < date && 'from ' + short(i.date, date)]
    return <TickRow key={i.id} text={i.text} done={!!i.done} sub={parts.filter(Boolean).join(', ').replace(/^from/, 'From')} className={i.done ? 'finished' : ''} onTick={() => put('items', i.id, { done: i.done ? undefined : date })} onOpen={() => setEdit({ kind: 'items', id: i.id })} />
  }
  return (
    <>
      <div className="bar">
        <select aria-label="Show category" value={filter} onChange={(e) => setCat(e.target.value)}>
          <option value="">All categories</option>
          {data.cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <button type="button" className="btn" onClick={() => setEdit({ kind: 'items' })}>Add</button>
      </div>
      {lists.map((l) => (
        <button key={l.id} type="button" className="listday" onClick={() => { setList(l.id); setTab('Lists') }}>
          <span><b>{l.name}</b>{l.left} on the list</span>
          <Icon name="right" />
        </button>
      ))}
      <section>
        <h2 className="ruled">Pending<span>{pending.length}</span></h2>
        {pending.map(row)}
        {!pending.length && <Empty>Nothing pending. Press Add to plan some work for this day.</Empty>}
      </section>
      {!filter && (
        <section>
          <h2 className="ruled">Miscellaneous<span>{misc.length}</span></h2>
          {misc.map(row)}
          <QuickAdd to="Miscellaneous" button="Add miscellaneous" onAdd={(text) => put('items', undefined, { text, cat: MISC, person: '', date })} />
        </section>
      )}
      <section>
        <h2 className="ruled accomplished">Accomplished<span>{finished.length}</span></h2>
        {finished.map(row)}
        {!finished.length && <Empty>Tick a pending item and it moves here.</Empty>}
      </section>
    </>
  )
}
