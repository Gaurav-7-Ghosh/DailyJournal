import { useStore } from '../store'
import { Empty } from '../ui'

export function Journal() {
  const { data, date, update } = useStore()
  const due = <T extends { done?: string; date: string }>(list: T[]) => list.filter((x) => !x.done && x.date <= date)
  const talk = data.people
    .map((p) => ({
      ...p,
      lines: [
        ...due(data.team).filter((t) => t.person === p.id).map((t) => ({ id: t.id, what: t.by === 'me' ? 'Give an update' : 'Get an update', text: t.text })),
        ...due(data.items).filter((i) => i.person === p.id).map((i) => ({ id: i.id, what: 'Discuss', text: i.text })),
      ],
    }))
    .filter((p) => p.lines.length)
  return (
    <>
      <section>
        <h2><label htmlFor="journal">Journal</label></h2>
        <textarea
          id="journal"
          placeholder="How did the day go?"
          value={data.notes[date] ?? ''}
          onChange={(e) => {
            const text = e.target.value
            update('notes', ({ [date]: _, ...rest }) => (text ? { ...rest, [date]: text } : rest))
          }}
        />
      </section>
      <section className="talk">
        <h2>Talk to</h2>
        {talk.map((p) => (
          <div key={p.id}>
            <h3>{p.name}</h3>
            {p.lines.map((l) => <p key={l.id}><b>{l.what}:</b> {l.text}</p>)}
          </div>
        ))}
        {!talk.length && <Empty>No one to talk to for this day.</Empty>}
      </section>
    </>
  )
}
