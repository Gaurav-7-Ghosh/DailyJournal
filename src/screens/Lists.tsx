import { useRef, useState, type FormEvent } from 'react'
import { DAYS } from '../dates'
import { useStore } from '../store'
import type { Entry } from '../types'
import { Empty, TickRow } from '../ui'

export function Lists() {
  const { data, now, list, setList, put, setEdit, clearDone } = useStore()
  const [text, setText] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const known = new Set(data.lists.map((l) => l.id))
  // Another device can delete a list while this one adds to it. Those things stay visible here.
  const stray = data.entries.some((e) => !known.has(e.list))
  const all = [...data.lists, ...(stray ? [{ id: '', name: 'No list', day: undefined }] : [])]
  const open = all.find((l) => l.id === list) ?? all[0]
  const on = (id: string) => data.entries.filter((e) => (id ? e.list === id : !known.has(e.list)))
  const left = (id: string) => on(id).filter((e) => !e.done).length

  function add(e: FormEvent) {
    e.preventDefault()
    input.current?.focus() // keeps the keyboard up for the next one
    if (!text.trim()) return
    put('entries', undefined, { text: text.trim(), list: open.id })
    setText('')
  }

  const row = (e: Entry) => (
    <TickRow key={e.id} text={e.text} done={!!e.done} className={e.done ? 'finished' : ''} onTick={() => put('entries', e.id, { done: e.done ? undefined : now })} onOpen={() => setEdit({ kind: 'entries', id: e.id })} />
  )
  const here = open ? on(open.id) : []
  const todo = here.filter((e) => !e.done)
  const done = here.filter((e) => e.done)
  return (
    <>
      <div className="lists" role="group" aria-label="Lists">
        {all.map((l) => (
          <button key={l.id} type="button" className="plain" aria-pressed={l === open} onClick={() => setList(l.id)}>{l.name}{left(l.id) > 0 && ` ${left(l.id)}`}</button>
        ))}
        <button type="button" className="plain" onClick={() => setEdit({ kind: 'lists' })}>New list</button>
      </div>
      {open ? (
        <section>
          <div className="titlebar">
            <div>
              <h2>{open.name}</h2>
              <p className="sub">{todo.length} to do{open.day !== undefined && `, every ${DAYS[open.day]}`}</p>
            </div>
            {open.id && <button type="button" className="plain" aria-label={'Edit list ' + open.name} onClick={() => setEdit({ kind: 'lists', id: open.id })}>Edit</button>}
          </div>
          {open.id && (
            <form className="quick" onSubmit={add}>
              <input ref={input} aria-label={'Add to ' + open.name} placeholder="Add something" value={text} onChange={(e) => setText(e.target.value)} maxLength={300} autoComplete="off" enterKeyHint="done" />
              <button type="submit" className="btn">Add</button>
            </form>
          )}
          {todo.map(row)}
          {!todo.length && <Empty>{done.length ? 'All done.' : 'Nothing here yet. Add things as you think of them.'}</Empty>}
          {done.length > 0 && (
            <>
              <div className="titlebar donehead">
                <h3>Done {done.length}</h3>
                <button type="button" className="plain" onClick={() => clearDone(done)}>Clear done</button>
              </div>
              {done.map(row)}
            </>
          )}
        </section>
      ) : (
        <Empty>No lists yet. Press New list to start one.</Empty>
      )}
    </>
  )
}
