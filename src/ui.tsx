import { useRef, useState, type FormEvent, type ReactNode } from 'react'

const PATHS = {
  Day: 'M9 6h11M9 12h11M9 18h11M4 6h.5M4 12h.5M4 18h.5',
  Team: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.400 6.5 6M16 4.500a3.500 3.500 0 0 1 0 6.300M18 14.500c2.200.8 3.500 2.800 3.500 5.500',
  Habits: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12.500l3 3 5-6',
  Journal: 'M6 3h13v18H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8.500 8h7M8.500 12h7',
  Month: 'M4 5.500h16V20H4zM4 10h16M8.500 3v4M15.500 3v4',
  Lists: 'M10 6.500h10M10 17.500h10M3.500 6.500l1.500 1.500 2.500-3M3.500 17.500l1.500 1.500 2.500-3',
  Settings: 'M4 7h9M19 7h1M4 17h1M11 17h9M16 9.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM8 19.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  check: 'M5 12.500l4.500 4.500L19 7',
  close: 'M6 6l12 12M18 6L6 18',
  minus: 'M5 12h14',
  plus: 'M12 5v14M5 12h14',
}
export type IconName = keyof typeof PATHS
export const Icon = ({ name, size = 22 }: { name: IconName; size?: number }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={name === 'check' ? 2.6 : 1.8} strokeLinecap="round" strokeLinejoin="round">
    <path d={PATHS[name]} />
  </svg>
)

export const Empty = ({ children }: { children: ReactNode }) => <p className="empty">{children}</p>

/** A row with a tick box and text that opens the editor. */
export function TickRow(p: { done: boolean; onTick: () => void; text: string; sub?: ReactNode; onOpen: () => void; className?: string }) {
  return (
    <div className={'row ' + (p.className ?? '')}>
      <label className="tick">
        <input type="checkbox" checked={p.done} onChange={p.onTick} aria-label={`${p.text}, done`} />
      </label>
      <button type="button" className="rowtext" onClick={p.onOpen}>
        <span className="text">{p.text}</span>
        {p.sub && <span className="sub">{p.sub}</span>}
      </button>
    </div>
  )
}

/** A box to type something and add it, then the next one. */
export function QuickAdd({ to, button, onAdd }: { to: string; button?: string; onAdd: (text: string) => void }) {
  const [text, setText] = useState('')
  const input = useRef<HTMLInputElement>(null)
  function add(e: FormEvent) {
    e.preventDefault()
    input.current?.focus() // keeps the keyboard up for the next one
    if (!text.trim()) return
    onAdd(text.trim())
    setText('')
  }
  return (
    <form className="quick" onSubmit={add}>
      <input ref={input} aria-label={'Add to ' + to} placeholder="Add something" value={text} onChange={(e) => setText(e.target.value)} maxLength={300} autoComplete="off" enterKeyHint="done" />
      <button type="submit" className="btn" aria-label={button}>Add</button>
    </form>
  )
}

export function Segments<T extends string>(p: { label: string; options: readonly T[]; value: T; onPick: (v: T) => void }) {
  return (
    <div role="group" aria-label={p.label} className="segments">
      {p.options.map((o) => (
        <button key={o} type="button" aria-pressed={o === p.value} onClick={() => p.onPick(o)}>{o}</button>
      ))}
    </div>
  )
}

export function Pager(p: { title: string; onPrev: () => void; onNext?: () => void; unit: string }) {
  return (
    <div className="pager">
      <button type="button" className="square" aria-label={'Earlier ' + p.unit} onClick={p.onPrev}><Icon name="left" /></button>
      <span aria-live="polite">{p.title}</span>
      <button type="button" className="square" aria-label={'Later ' + p.unit} disabled={!p.onNext} onClick={p.onNext}><Icon name="right" /></button>
    </div>
  )
}

export const DayHeads = () => (
  <div className="seven heads" aria-hidden="true">
    {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <span key={d}>{d}</span>)}
  </div>
)
