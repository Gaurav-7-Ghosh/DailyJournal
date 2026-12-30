// The ten colours a person can set, and every other shade worked out from them so text stays readable.
export const DEFAULTS = {
  head: '#33414E', btn: '#23292E', page: '#FAFAF8', panel: '#E3E6E3', done: '#5F7161',
  iowe: '#8A4B3F', them: '#CFD8DC', event: '#8A4B3F', plan: '#A88A45', work: '#48606F',
}
export type Role = keyof typeof DEFAULTS
export type Colors = Partial<Record<Role, string>>

export const ROLES: { key: Role; name: string; about: string }[] = [
  { key: 'head', name: 'Header', about: 'Top of every screen, the selected date and goal bars' },
  { key: 'btn', name: 'Buttons', about: 'Add, Save and the Week or Month switch' },
  { key: 'page', name: 'Background', about: 'Behind your lists' },
  { key: 'panel', name: 'Panels', about: 'Tab bar and Talk to' },
  { key: 'done', name: 'Done', about: 'Accomplished items and habit ticks' },
  { key: 'iowe', name: 'I give the update', about: 'Team items you owe' },
  { key: 'them', name: 'They update me', about: 'Team items owed to you' },
  { key: 'event', name: 'Events', about: 'Month calendar and list' },
  { key: 'plan', name: 'Plans', about: 'Month calendar and list' },
  { key: 'work', name: 'Work', about: 'Month calendar and list' },
]
export const SWATCHES: [string, string][] = [
  ['#33414E', 'Slate'], ['#48606F', 'Steel'], ['#A9BBC4', 'Mist'], ['#CFD8DC', 'Pale blue'], ['#3B4A3F', 'Forest'], ['#5F7161', 'Sage'], ['#B7C1B5', 'Pale sage'],
  ['#8A4B3F', 'Brick'], ['#C49A8F', 'Clay pink'], ['#A88A45', 'Ochre'], ['#D9CFB4', 'Sand'], ['#6B5468', 'Plum'], ['#23292E', 'Ink'], ['#FAFAF8', 'Paper'],
]
export const THEMES: { name: string; colors: Colors }[] = [
  { name: 'Slate', colors: {} },
  { name: 'Forest', colors: { head: '#3B4A3F', btn: '#26302A', panel: '#E0E6DD', them: '#CAD6CB', work: '#4F6659' } },
  { name: 'Plum', colors: { head: '#4A3B4C', btn: '#2F2532', panel: '#E8E3E8', them: '#D9D0DB', iowe: '#7D4560', event: '#7D4560', work: '#5C5673' } },
  { name: 'Night', colors: { head: '#12171B', btn: '#C9D3D8', page: '#1F262C', panel: '#2B343B', done: '#6F8571', iowe: '#B56F60', them: '#3D4B55', event: '#C98676', plan: '#C2A869', work: '#8FA9B8' } },
]
export const isHex = (c: unknown): c is string => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)

const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))
function mix(a: string, b: string, t: number): string {
  const y = rgb(b)
  return '#' + rgb(a).map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')
}
function lum(c: string): number {
  const [r, g, b] = rgb(c).map((n) => {
    const v = n / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export function contrast(a: string, b: string): number {
  const x = lum(a), y = lum(b)
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}
/** Text colour for a background. */
export function on(bg: string): string {
  const best = (a: string, b: string) => (contrast(a, bg) >= contrast(b, bg) ? a : b)
  const c = best('#23292E', '#FAFAF8')
  return contrast(c, bg) >= 4.5 ? c : best('#000000', '#FFFFFF')
}
/** Shifts a colour towards the text colour until it stands out enough. */
function clear(c: string, bg: string, min: number): string {
  const end = on(bg)
  for (let t = 0; t < 1; t += 0.05) if (contrast(mix(c, end, t), bg) >= min) return mix(c, end, t)
  return end
}
export function theme(colors: Colors) {
  const c = { ...DEFAULTS, ...colors }
  const ink = on(c.page), panelInk = on(c.panel), onHead = on(c.head)
  const lift = mix(c.head, onHead, 0.1)
  return {
    ...c, ink, panelInk, onHead,
    onBtn: on(c.btn), onDone: on(c.done), onIowe: on(c.iowe), onThem: on(c.them),
    faint: mix(c.page, ink, 0.05),
    muted: clear(mix(ink, c.page, 0.28), c.page, 5),
    panelMuted: clear(mix(panelInk, c.panel, 0.2), c.panel, 4.5),
    border: clear(mix(ink, c.page, 0.42), c.page, 3),
    line: mix(ink, c.page, 0.82),
    panelLine: mix(panelInk, c.panel, 0.68),
    headCell: contrast(onHead, lift) >= 4.5 ? lift : mix(c.head, lum(onHead) > 0.4 ? '#000000' : '#FFFFFF', 0.12),
    mark: clear(c.head, c.page, 3),
    panelMark: clear(c.iowe, c.panel, 3),
    doneText: clear(c.done, c.page, 4.5),
    eventMark: clear(c.event, c.page, 3), planMark: clear(c.plan, c.page, 3), workMark: clear(c.work, c.page, 3),
    eventText: clear(c.event, c.page, 4.5), planText: clear(c.plan, c.page, 4.5), workText: clear(c.work, c.page, 4.5),
  }
}
export function applyTheme(colors: Colors) {
  const t = theme(colors)
  const root = document.documentElement
  for (const [k, v] of Object.entries(t)) root.style.setProperty('--' + k, v)
  root.style.colorScheme = lum(t.page) > 0.3 ? 'light' : 'dark'
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', t.head)
}
