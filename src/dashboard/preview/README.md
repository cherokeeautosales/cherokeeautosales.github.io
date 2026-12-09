# Dashboard preview mode (development only)

`npm run dashboard:preview` starts `astro dev` on port 4330 with the Firebase
modules used by the dashboard swapped for the in-memory fakes in this folder.
Nothing talks to the real Firebase project: no real login, no Firestore reads or
writes, no Storage uploads. Changes vanish when the page reloads.

Test login (preview only, not a real account): `preview@cherokee.test` / `preview-only`

The swap is wired in `astro.config.mjs` and only happens when `npm run dashboard:preview` (or `DASH_PREVIEW=1`)
**and** the command is `astro dev`, so `astro build` always uses real Firebase.
