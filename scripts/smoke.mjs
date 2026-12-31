// Click-through test at iPhone 15 Pro size against the build.
// Usage: npm run build && npm run smoke   (set CHROMIUM=<path> if Playwright can't find its own browser)
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { startFakeSupabase } from './fake-supabase.mjs'

const shots = 'screenshots'
mkdirSync(shots, { recursive: true })
const server = await preview({ preview: { port: 4179, strictPort: true }, logLevel: 'error' })
const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {})
const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, timezoneId: 'Asia/Kolkata', locale: 'en-GB' })
ctx.setDefaultTimeout(5000)
await ctx.route('https://fonts.g*/**', (r) => (process.env.FONTS ? r.continue() : r.abort()))
const page = await ctx.newPage()
const failed = []
page.on('pageerror', (e) => failed.push(e.message))
await page.clock.install({ time: new Date('2027-01-06T10:00:00+05:30') })

const button = (name, exact = true) => page.getByRole('button', { name, exact })
const tab = (name) => page.getByRole('navigation').getByRole('button', { name }).click()
const save = () => page.getByRole('dialog').getByRole('button', { name: 'Save' }).click()
const step = async (name, fn) => {
  try {
    await fn()
    const wide = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
    assert.ok(!wide, 'the page scrolls sideways')
    console.log('ok  ', name)
  } catch (e) {
    console.log('FAIL', name, e.message.split('\n').slice(0, 4).join(' | '))
    failed.push(name)
  }
  await page.screenshot({ path: `${shots}/${name.replace(/\W+/g, '-')}.png` })
}
const addItem = async (text, date, who) => {
  await button('Add').click()
  await page.getByPlaceholder('What needs doing?').fill(text)
  if (who) await page.getByLabel('Talk to').selectOption({ label: who })
  if (date) await page.getByLabel('Date').fill(date)
  await save()
}

await page.goto('http://localhost:4179/')
await step('01 settings team', async () => {
  await button('Settings').click()
  for (const name of ['Asha', 'Daniel']) {
    await button('Add team member').click()
    await page.getByPlaceholder('Name').fill(name)
    await save()
  }
  await button('Edit Daniel').waitFor()
})
await step('02 day', async () => {
  await tab('Day')
  await addItem('Raise the staging database disk', '', 'Asha')
  await addItem('Confirm the on-call rota', '2027-01-04')
  await addItem('Plan the restore drill', '2027-01-20')
  await page.getByText('Infra, from Mon 4').waitFor()
  await page.getByRole('heading', { name: 'Pending 2' }).waitFor()
  await page.getByLabel('Raise the staging database disk, done').check()
  await page.getByRole('heading', { name: 'Pending 1' }).waitFor()
  await page.getByRole('heading', { name: 'Accomplished 1' }).waitFor()
})
await step('03 delete and undo', async () => {
  await button('Confirm the on-call rota', false).click()
  await button('Delete').click()
  await page.getByRole('heading', { name: 'Pending 0' }).waitFor()
  await button('Undo').click()
  await page.getByRole('heading', { name: 'Pending 1' }).waitFor()
})
await step('04 team', async () => {
  await tab('Team')
  await button('Add').click()
  await page.getByPlaceholder('What are they working on?').fill('Migrate the CI runners')
  await page.getByLabel('Assigned to').selectOption({ label: 'Daniel' })
  await save()
  await page.getByLabel('Who gives the update on Migrate the CI runners').selectOption({ label: 'I update Daniel' })
  await page.getByLabel('Show updates').selectOption({ label: 'Owed to me' })
  await page.getByText('No updates here.').waitFor()
  await page.getByLabel('Show updates').selectOption({ label: 'All updates' })
})
await step('05 journal', async () => {
  await tab('Journal')
  await page.getByLabel('Journal').fill('First entry.\nIt works.')
  await page.getByText('Give an update: Migrate the CI runners').waitFor()
  await button('Tuesday 5').click()
  assert.equal(await page.getByLabel('Journal').inputValue(), '')
  await button('Today').click()
  assert.match(await page.getByLabel('Journal').inputValue(), /First entry/)
})
await step('06 habits week', async () => {
  await tab('Habits')
  for (const d of ['Mon 4 Jan', 'Tue 5 Jan', 'Wed 6 Jan']) await button('Piano practice, ' + d).click()
  await page.getByText('3 days in a row').waitFor()
  await page.getByText('3 of 3 days so far').waitFor()
  assert.ok(await button('Piano practice, Thu 7 Jan').isDisabled())
})
await step('07 habits month', async () => {
  await button('Earlier week').click()
  await button('Theory, Thu 31 Dec').click()
  await page.getByRole('group', { name: 'View' }).getByRole('button', { name: 'Month' }).click()
  await page.getByText('January 2027').last().waitFor()
  await button('Earlier month').click()
  assert.equal(await button('Theory, Thu 31 Dec').getAttribute('aria-pressed'), 'true')
  await button('Later month').click()
  assert.ok(await button('Later month').isDisabled())
})
await step('08 month', async () => {
  await tab('Month')
  await button('Add').first().click()
  await page.getByPlaceholder('What is happening?').fill('Team retro')
  await page.getByLabel('Date').fill('2027-01-08')
  await page.getByLabel('Time, optional').fill('16:00')
  await save()
  await page.getByText('Event, 4:00 pm').waitFor()
  await button('Add goal').click()
  await page.getByPlaceholder('What do you want to finish?').fill('Move CI to the new cluster')
  await save()
  await button('One step done on Move CI to the new cluster').click()
  await page.getByText('1 of 5 steps').waitFor()
  await button('Fri 8 Jan, Event').click()
  await page.getByRole('heading', { name: 'From Fri 8' }).waitFor()
  await button('Later month').click()
  await page.getByText('No goals for this month yet.').waitFor()
  await button('Today').click()
})
await step('09 colours', async () => {
  await button('Settings').click()
  await button('Night').click()
  await button('Header', false).click()
  await button('Header: Plum').click()
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('header')).backgroundColor), 'rgb(107, 84, 104)')
})
await step('09b lists', async () => {
  await tab('Lists')
  const add = page.getByLabel('Add to Groceries')
  for (const x of ['Milk', 'Rice', 'Onions']) {
    await add.fill(x)
    await add.press('Enter')
  }
  await page.getByText('3 to do, every Saturday').waitFor()
  await page.getByLabel('Milk, done').check()
  await page.getByRole('heading', { name: 'Done 1' }).waitFor()
  await button('Clear done').click()
  await page.getByText('Milk').waitFor({ state: 'detached' })
  await button('Undo').click()
  await page.getByLabel('Milk, done').waitFor()
  await button('New list').click()
  await page.getByPlaceholder('What is the list for?').fill('Pharmacy')
  await save()
  await page.getByLabel('Add to Pharmacy').fill('Plasters')
  await button('Add').click()
  await button('Edit list Pharmacy').click()
  await button('Delete').click()
  await page.getByText('Plasters').waitFor({ state: 'detached' })
  await button('Undo').click()
  await button('Pharmacy 1').click()
  await button('Plasters').click()
  await page.getByRole('dialog').getByRole('combobox').selectOption({ label: 'To look into' })
  await save()
  await button('To look into 1').waitFor()
  await button('Groceries 2').click()
})
await step('09c list on its day', async () => {
  await tab('Day')
  assert.equal(await page.getByText('2 on the list').count(), 0)
  await button('Saturday 9').click()
  await page.screenshot({ path: `${shots}/09c-saturday.png` })
  await button('Groceries 2 on the list', false).click()
  await page.getByText('2 to do, every Saturday').waitFor()
  await tab('Day')
  await button('Today').click()
})
let backup = ''
await step('10 kept after reload', async () => {
  await page.reload()
  await page.getByRole('heading', { name: 'Accomplished 1' }).waitFor()
  assert.equal(await page.evaluate(() => document.documentElement.style.getPropertyValue('--head')), '#6B5468')
})
await step('11 backup and restore', async () => {
  await button('Settings').click()
  const [file] = await Promise.all([page.waitForEvent('download'), button('Save a backup').click()])
  backup = await file.path()
  await button('Reset').click()
  await button('Edit Asha').click()
  await button('Delete').click()
  await page.getByLabel('Backup file').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"app":"other"}') })
  await page.getByText('Nothing was changed').waitFor()
  await page.getByLabel('Backup file').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: readFileSync(backup) })
  await button('Replace everything').click()
  await button('Edit Asha').waitFor()
  await page.getByText('Backup restored.').waitFor()
})
await step('12 next morning', async () => {
  await tab('Day')
  await page.clock.setFixedTime(new Date('2027-01-07T08:00:00+05:30'))
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await page.getByText('Thursday').waitFor()
  await page.getByRole('heading', { name: 'Accomplished 0' }).waitFor()
})

const fake = startFakeSupabase(4180, { 'me@example.com': 'secret-pass' })
// A row from another app in the same project must be left alone.
fake.rows.set('other', { user_id: 'u-me@example.com', store: 'entries', id: 'x', data: {}, deleted: false, modified: 1, synced_at: '2027-01-01T00:00:00.000Z' })
const signIn = async (p, password) => {
  await p.getByRole('button', { name: 'Settings', exact: true }).click()
  await p.getByLabel('Project URL').fill('http://localhost:4180')
  await p.getByLabel('Publishable key').fill('sb_publishable_test')
  await p.getByLabel('Email').fill('me@example.com')
  await p.getByLabel('Password').fill(password)
  await p.getByRole('button', { name: 'Sign in and sync' }).click()
}
const mac = await (await browser.newContext({ viewport: { width: 1200, height: 800 }, timezoneId: 'Asia/Kolkata', locale: 'en-GB' })).newPage()
mac.setDefaultTimeout(8000)
await mac.route('https://fonts.g*/**', (r) => r.abort())
mac.on('pageerror', (e) => failed.push(e.message))
await mac.clock.setFixedTime(new Date('2027-01-07T09:00:00+05:30'))
const nowSync = async (p) => {
  await p.getByRole('navigation').getByRole('button', { name: 'Day' }).click()
  await p.getByRole('button', { name: 'Settings', exact: true }).click()
  await p.getByRole('button', { name: 'Sync now' }).click()
  await p.getByText(/Last synced [^.]*\.$/).waitFor()
  await p.getByRole('navigation').getByRole('button', { name: 'Day' }).click()
}
await step('13 sync sign in', async () => {
  await signIn(page, 'wrong')
  await page.getByText('Invalid login credentials').waitFor()
  await page.getByLabel('Password').fill('secret-pass')
  await button('Sign in and sync').click()
  await page.getByText(/Last synced [^.]*\.$/).waitFor()
})
await step('14 second device gets everything', async () => {
  await mac.goto('http://localhost:4179/')
  await signIn(mac, 'secret-pass')
  await mac.getByRole('button', { name: 'Edit Asha' }).waitFor()
  await mac.getByRole('navigation').getByRole('button', { name: 'Day' }).click()
  await mac.getByText('Confirm the on-call rota').waitFor()
  await mac.screenshot({ path: `${shots}/14-mac.png` })
  assert.equal(fake.rows.get('other').modified, 1)
})
await step('15 changes travel both ways', async () => {
  await mac.getByLabel('Confirm the on-call rota, done').check()
  await nowSync(mac)
  await tab('Day')
  await addItem('Added on the phone')
  fake.expire() // the phone must renew its sign-in
  await nowSync(page)
  await page.getByRole('heading', { name: 'Accomplished 1' }).waitFor()
  await nowSync(mac)
  await mac.getByText('Added on the phone').waitFor()
})
await step('16 offline then back', async () => {
  await ctx.setOffline(true)
  await addItem('Written with no signal')
  await button('Settings').click()
  await button('Sync now').click()
  await page.getByText('Offline. Changes will sync').waitFor()
  await ctx.setOffline(false)
  await nowSync(page)
  await nowSync(mac)
  await mac.getByText('Written with no signal').waitFor()
})
await step('17 two tabs do not overwrite each other', async () => {
  const other = await mac.context().newPage()
  await other.route('https://fonts.g*/**', (r) => r.abort())
  await other.clock.setFixedTime(new Date('2027-01-07T09:00:00+05:30'))
  await other.goto('http://localhost:4179/')
  await other.getByRole('button', { name: 'Add', exact: true }).click()
  await other.getByPlaceholder('What needs doing?').fill('From the second tab')
  await other.getByRole('dialog').getByRole('button', { name: 'Save' }).click()
  await mac.getByText('From the second tab').waitFor()
  await other.close()
})
await step('17b updating from a version without lists keeps entries and fetches lists', async () => {
  await mac.evaluate(() => new Promise((resolve, reject) => {
    const req = indexedDB.open('work-journal', 1)
    req.onsuccess = () => {
      const t = req.result.transaction('data', 'readwrite')
      const s = t.objectStore('data')
      s.delete('lists')
      s.delete('entries')
      s.get('track').onsuccess = (e) => {
        const track = e.target.result
        for (const k of Object.keys(track.times)) if (/^(lists|entries)\//.test(k)) delete track.times[k]
        s.put(track, 'track')
      }
      t.oncomplete = resolve
      t.onerror = reject
    }
  }))
  await mac.reload()
  await mac.getByText('From the second tab').waitFor()
  await mac.getByRole('navigation').getByRole('button', { name: 'Lists' }).click()
  await mac.getByText('Onions').waitFor()
  await mac.getByRole('button', { name: 'Pharmacy' }).waitFor()
})
await step('18 sign out keeps entries', async () => {
  await button('Settings').click()
  await button('Sign out').click()
  await page.getByLabel('Project URL').waitFor()
  await tab('Day')
  await page.getByText('Written with no signal').waitFor()
})
fake.close()
await browser.close()
await server.close()
if (failed.length) {
  console.log('\nFailed:', failed)
  process.exit(1)
}
console.log('\nAll steps passed')
process.exit(0)
