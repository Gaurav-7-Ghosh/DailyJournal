import type { Colors } from './theme'

export interface Named { id: string; name: string }
/** The `cat` of errands and other things that aren't work. Not in `cats`, so older versions show these as "No category". */
export const MISC = 'miscellaneous'
/** A work item, or something miscellaneous. `done` is the day it was ticked off. */
export interface Item { id: string; text: string; cat: string; person: string; date: string; done?: string }
/** A task a team member has. `by` says who gives the update, `date` when it is due. */
export interface TeamItem { id: string; text: string; person: string; by: 'them' | 'me'; date: string; done?: string }
export interface CalEvent { id: string; text: string; kind: 'Event' | 'Plan'; date: string; time: string }
export interface Habit { id: string; name: string; created: string; done: string[] }
export interface Goal { id: string; text: string; month: string; steps: number; total: number }
/** A running list, such as groceries. `day` (0 = Monday) is when it gets done, if it has a usual day. */
export interface List extends Named { day?: number }
/** Something on a list. `done` is the day it was ticked off. */
export interface Entry { id: string; text: string; list: string; done?: string }

export interface Data {
  items: Item[]
  team: TeamItem[]
  events: CalEvent[]
  habits: Habit[]
  goals: Goal[]
  lists: List[]
  entries: Entry[]
  notes: Record<string, string>
  people: Named[]
  cats: Named[]
  colors: Colors
}
export type ListKey = 'items' | 'team' | 'events' | 'habits' | 'goals' | 'lists' | 'entries' | 'people' | 'cats'
export type Tab = 'Day' | 'Team' | 'Habits' | 'Journal' | 'Month' | 'Lists' | 'Settings'
/** The add or edit sheet. With no `id` it adds. */
export interface Edit { kind: ListKey; id?: string }
