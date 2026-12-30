# Notes for Claude sessions

- Constraints: zero cost, offline-first, data stays on the device. The repo may be public, so never commit real names, tasks or journal text.
- Check: `npm run typecheck && npm test && npm run build && npm run smoke`. If Playwright can't find its own browser, set `CHROMIUM=<path>`.
- Changing the shape of stored data needs a migration in `store.tsx` and a new backup version in `data.ts`: people have data on their phones.
- Colours: use the custom properties from `theme.ts`, never a fixed colour, so every theme stays readable.
