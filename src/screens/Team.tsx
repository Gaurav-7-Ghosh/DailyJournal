import { useState } from 'react'
import { short } from '../dates'
import { useStore } from '../store'
import { Empty, TickRow } from '../ui'

export function Team() {
  const { data, date, put, setEdit } = useStore()
  const [side, setSide] = useState('')
  const tasks = data.team
    .filter((t) => (!t.done || t.done === date) && (!side || t.by === side))
    .sort((a, b) => a.date.localeCompare(b.date))
  const known = new Set(data.people.map((p) => p.id))
  const groups = [
    ...data.people.map((p) => ({ id: p.id, name: p.name, tasks: tasks.filter((t) => t.person === p.id) })),
    { id: '', name: 'No team member', tasks: tasks.filter((t) => !known.has(t.person)) },
  ].filter((g) => g.tasks.length || (g.id && !side))

  if (!data.people.length && !groups.length)
    return (
      <section>
        <h2>Team items</h2>
        <Empty>Add the people you work with. Then you can note what each one is working on, and who owes the next update.</Empty>
        <button type="button" className="btn" onClick={() => setEdit({ kind: 'people' })}>Add team member</button>
      </section>
    )
  return (
    <>
      <div className="bar">
        <select aria-label="Show updates" value={side} onChange={(e) => setSide(e.target.value)}>
          <option value="">All updates</option>
          <option value="them">Owed to me</option>
          <option value="me">I owe</option>
        </select>
        <button type="button" className="btn" disabled={!data.people.length} onClick={() => setEdit({ kind: 'team' })}>Add item</button>
      </div>
      <button type="button" className="plain newmember" onClick={() => setEdit({ kind: 'people' })}>Add team member</button>
      {groups.map((g) => (
        <section key={g.id}>
          <h2 className="ruled person">{g.name}</h2>
          {g.tasks.map((t) => (
            <div key={t.id} className="teamitem">
              <TickRow text={t.text} done={!!t.done} sub={t.done ? 'Update done' : `${t.date < date ? 'Update was due' : 'Update due'} ${short(t.date, date)}`} onTick={() => put('team', t.id, { done: t.done ? undefined : date })} onOpen={() => setEdit({ kind: 'team', id: t.id })} />
              <select aria-label={`Who gives the update on ${t.text}`} className={t.done ? 'by' : 'by ' + t.by} value={t.by} onChange={(e) => put('team', t.id, { by: e.target.value })}>
                <option value="them">{g.id ? g.name + ' updates me' : 'They update me'}</option>
                <option value="me">{g.id ? 'I update ' + g.name : 'I update them'}</option>
              </select>
            </div>
          ))}
          {!g.tasks.length && <Empty>No open items.</Empty>}
        </section>
      ))}
      {!groups.length && <Empty>No updates here.</Empty>}
    </>
  )
}
