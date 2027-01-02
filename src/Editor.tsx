import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { newId } from './data'
import { DAYS, monthName, monthOf } from './dates'
import { useStore } from './store'
import { MISC, type Edit, type ListKey } from './types'
import { Icon } from './ui'

const NAMES: Record<ListKey, string> = { items: 'work item', team: 'team item', events: 'event or plan', habits: 'habit', goals: 'goal', lists: 'list', entries: 'list item', people: 'team member', cats: 'category' }
const HINTS: Record<ListKey, string> = { items: 'What needs doing?', team: 'What are they working on?', events: 'What is happening?', habits: 'What will you do every day?', goals: 'What do you want to finish?', lists: 'What is the list for?', entries: 'What is it?', people: 'Name', cats: 'Name' }

export function Editor({ edit }: { edit: Edit }) {
  const { data, date, now, setEdit, put, remove, setList } = useStore()
  const { kind, id } = edit
  const old = id ? (data[kind] as { id: string }[]).find((r) => r.id === id) : undefined
  const [f, setF] = useState<Record<string, string>>(() => {
    const base: Record<string, string> = { text: '', cat: data.cats[0]?.id ?? '', person: kind === 'team' ? (data.people[0]?.id ?? '') : '', date, by: 'them', kind: 'Event', time: '', day: '', list: '', total: '5', steps: '0' }
    if (old) for (const [k, v] of Object.entries(old)) if (typeof v === 'string' || typeof v === 'number') base[k === 'name' ? 'text' : k] = String(v)
    return base
  })
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => ref.current?.showModal(), [])
  const close = () => setEdit(null)
  const misc = kind === 'items' && f.cat === MISC
  const title = (id ? 'Edit ' : 'Add ') + (misc ? 'miscellaneous' : NAMES[kind])
  const set = (k: string) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })

  function submit(e: FormEvent) {
    e.preventDefault()
    const text = f.text.trim()
    if (!text) return
    const total = Math.min(50, Math.max(1, Math.round(Number(f.total)) || 1))
    const made = newId()
    const values: Record<ListKey, object> = {
      items: { text, cat: f.cat, person: f.cat === MISC ? '' : f.person, date: f.date },
      team: { text, person: f.person, by: f.by, date: f.date },
      events: { text, kind: f.kind, date: f.date, time: f.time },
      habits: old ? { name: text } : { name: text, created: now, done: [] },
      goals: old ? { text, total, steps: Math.min(total, Number(f.steps)) } : { text, total, steps: 0, month: monthOf(date) },
      lists: { id: id ?? made, name: text, day: f.day ? Number(f.day) : undefined },
      entries: { text, list: f.list },
      people: { name: text },
      cats: { name: text },
    }
    put(kind, id, values[kind])
    if (kind === 'lists' && !id) setList(made)
    close()
  }

  const field = (label: string, control: ReactNode) => <label className="field"><span>{label}</span>{control}</label>
  const person = (none: boolean) => (
    <select value={f.person} onChange={set('person')} required={!none}>
      {(none || !data.people.some((p) => p.id === f.person)) && <option value="">{none ? 'No one' : 'Choose'}</option>}
      {data.people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
    </select>
  )
  const when = <input type="date" value={f.date} onChange={set('date')} required />

  return (
    <dialog ref={ref} onClose={close} aria-label={title}>
      <form onSubmit={submit}>
        <div className="titlebar">
          <h2>{title}</h2>
          <button type="button" className="square" aria-label="Close" onClick={close}><Icon name="close" /></button>
        </div>
        <input className="wide" aria-label={NAMES[kind]} placeholder={HINTS[kind]} value={f.text} onChange={set('text')} required maxLength={300} autoFocus autoComplete="off" />
        {kind === 'items' && (
          <div className="fields">
            {field('Category', <select value={f.cat} onChange={set('cat')}>
              {!misc && !data.cats.some((c) => c.id === f.cat) && <option value={f.cat}>No category</option>}
              {data.cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              <option value={MISC}>Miscellaneous</option>
            </select>)}
            {!misc && field('Talk to', person(true))}
            {field('Date', when)}
          </div>
        )}
        {kind === 'team' && (
          <div className="fields">
            {field('Assigned to', person(false))}
            {field('Update', <select value={f.by} onChange={set('by')}><option value="them">They update me</option><option value="me">I update them</option></select>)}
            {field('Update due', when)}
          </div>
        )}
        {kind === 'events' && (
          <div className="fields">
            {field('Type', <select value={f.kind} onChange={set('kind')}><option>Event</option><option>Plan</option></select>)}
            {field('Date', when)}
            {field('Time, optional', <input type="time" value={f.time} onChange={set('time')} />)}
          </div>
        )}
        {kind === 'lists' && (
          <div className="fields">
            {field('Day to do it', <select value={f.day} onChange={set('day')}>
              <option value="">Any day</option>
              {DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}
            </select>)}
          </div>
        )}
        {kind === 'entries' && (
          <div className="fields">
            {field('List', <select value={f.list} onChange={set('list')}>
              {!data.lists.some((l) => l.id === f.list) && <option value={f.list}>No list</option>}
              {data.lists.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>)}
          </div>
        )}
        {kind === 'goals' && (
          <>
            <div className="fields">{field('Number of steps', <input type="number" inputMode="numeric" min={1} max={50} value={f.total} onChange={set('total')} required />)}</div>
            <p className="sub">For {monthName(old && 'month' in old ? String(old.month) : monthOf(date))}</p>
          </>
        )}
        <div className="actions">
          {id && <button type="button" className="plain" onClick={() => { close(); remove(kind, id, f.text.trim() || NAMES[kind]) }}>Delete</button>}
          <button type="submit" className="btn">Save</button>
        </div>
      </form>
    </dialog>
  )
}
