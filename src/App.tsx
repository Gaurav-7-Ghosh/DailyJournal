import { addDays, dayNum, DAYS, monthName, monthOf, weekday, weekOf } from './dates'
import { Editor } from './Editor'
import { DayScreen } from './screens/Day'
import { Habits } from './screens/Habits'
import { Journal } from './screens/Journal'
import { Lists } from './screens/Lists'
import { Month } from './screens/Month'
import { Settings } from './screens/Settings'
import { Team } from './screens/Team'
import { useStore } from './store'
import type { Tab } from './types'
import { Icon } from './ui'

const TABS = ['Day', 'Team', 'Habits', 'Journal', 'Month', 'Lists'] as const
const SCREENS: Record<Tab, () => JSX.Element> = { Day: DayScreen, Team, Habits, Journal, Month, Lists, Settings }

export function App() {
  const { date, setDate, now, tab, setTab, toast, notSaved, edit } = useStore()
  const Screen = SCREENS[tab]
  const strip = tab === 'Day' || tab === 'Team' || tab === 'Journal'
  return (
    <>
      <header>
        <div className="date">
          <h1>{dayNum(date)}</h1>
          <p><strong>{DAYS[weekday(date)]}</strong>{monthName(monthOf(date))}</p>
          {date !== now && <button type="button" className="today" onClick={() => setDate(now)}>Today</button>}
          <button type="button" className="gear" aria-label="Settings" aria-pressed={tab === 'Settings'} onClick={() => setTab(tab === 'Settings' ? 'Day' : 'Settings')}>
            <Icon name="Settings" size={24} />
          </button>
        </div>
        {strip && (
          <div className="week">
            <button type="button" className="turn" aria-label="Week before" onClick={() => setDate(addDays(date, -7))}><Icon name="left" size={18} /></button>
            {weekOf(date).map((d) => (
              <button key={d} type="button" className={d === now ? 'now' : ''} aria-pressed={d === date} aria-label={`${DAYS[weekday(d)]} ${dayNum(d)}`} onClick={() => setDate(d)}>
                <span>{DAYS[weekday(d)].slice(0, 3)}</span>
                <b>{dayNum(d)}</b>
              </button>
            ))}
            <button type="button" className="turn" aria-label="Week after" onClick={() => setDate(addDays(date, 7))}><Icon name="right" size={18} /></button>
          </div>
        )}
      </header>
      <main>
        {notSaved && <p role="alert" className="warn">This browser isn’t letting the app save. Anything you add will be lost when you close it. Private browsing or full storage can cause this.</p>}
        <Screen />
      </main>
      {toast && (
        <div className="toast" role="status">
          <span>{toast.text}</span>
          <button type="button" onClick={toast.undo}>Undo</button>
        </div>
      )}
      <nav aria-label="Sections">
        {TABS.map((t) => (
          <button key={t} type="button" aria-current={t === tab ? 'page' : undefined} onClick={() => setTab(t)}><Icon name={t} />{t}</button>
        ))}
      </nav>
      {edit && <Editor key={edit.kind + (edit.id ?? '')} edit={edit} />}
    </>
  )
}
