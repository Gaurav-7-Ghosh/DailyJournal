# Work journal

A daily work planner, journal and habit tracker for the iPhone. It runs in the browser, installs to the Home Screen and works offline. Everything is stored on the device in IndexedDB. Optional [sync](docs/SYNC.md) keeps your devices in step through your own free Supabase project; without it, nothing you enter leaves the device.

- **Day**: pending work by category and who to talk to. Unfinished items carry over, and ticking one moves it to Accomplished. Errands and other things that aren't work go under Miscellaneous.
- **Team**: what each team member is working on, and who owes the next update.
- **Habits**: daily ticks, viewed by week or month, with past months.
- **Journal**: a page for each day, next to who to talk to.
- **Month**: calendar of events, plans and work, and goals for the month.
- **Lists**: things to add as you think of them, such as groceries or things to look into, then tick off in one go. A list can have a usual day, and shows on the Day tab that day.
- **Settings**: team members, categories, colours, sync, and backup and restore.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run typecheck
npm test           # dates, colour contrast and sync merging
npm run build      # dist/: one self-contained index.html, plus manifest, icons and service worker
npm run smoke      # click-through at iPhone size against the build (needs Playwright's Chromium)
```

## Put it on the iPhone

`.github/workflows/deploy.yml` checks every push and publishes `main` to GitHub Pages.

1. Once: in the repo on GitHub, open Settings > Pages and set Source to **GitHub Actions**.
2. Push to `main`, or re-run the latest "Build and deploy" run from the Actions tab.
3. On the iPhone, open `https://gaurav-7-ghosh.github.io/DailyJournal/` in Safari, then Share > Add to Home Screen.

Data lives on each device, so a new version never touches it. Safari and the Home Screen app keep separate data, so add it to the Home Screen before you start using it, and save a backup from Settings now and then.

## Layout

```
src/
  types.ts    data model          db.ts     IndexedDB, one record per collection
  data.ts     starter data and backup files
  dates.ts    'YYYY-MM-DD' date helpers and habit streaks
  theme.ts    the ten colours a person can set, and the shades worked out from them
  records.ts  splits data into records for sync, and merges other devices' changes
  sync.ts     Supabase sign-in, pull and push
  store.tsx   React context: state in memory, written to IndexedDB on every change
  Editor.tsx  the add and edit sheet for every kind of record
  screens/    Day, Team, Habits, Journal, Month, Lists, Settings
```
