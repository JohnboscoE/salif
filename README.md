# Salif

[![Tests](https://github.com/JohnboscoE/salif/actions/workflows/test.yml/badge.svg?branch=main)](https://github.com/JohnboscoE/salif/actions/workflows/test.yml)

Check before you travel. Salif shows which public primary health clinics in Chikun Local Government Area, Kaduna State, Nigeria, last reported having 8 essential medicines, and how long ago each report was made.

A report is shown as the clinic reported it. Nobody checks the shelf, and stock can change the same day, so every status carries its age: under 48 hours is fresh, 48 hours to 7 days may have changed, and anything older is shown only as dated history. A clinic that has never reported says "No report yet". If reports cannot be loaded, the app says "Couldn't load stock reports" instead, and never confuses the two.

Salif does not give medical advice. In an emergency, go to the nearest hospital.

## Who this is for

Salif is for people who already know which medicine they need — a repeat prescription, an ongoing condition, or a routine antenatal visit. It answers "where can I get this?", not "what should I take?"

**Salif does not:**

- diagnose anything, or suggest which medicine to take
- dispense, deliver, or reserve medicine — you still collect at the clinic
- guarantee stock will be there when you arrive. There is no reservation. A clinic can run out the same day, and several people acting on the same report can empty a shelf between them.

Every status is what a clinic reported, with the date it was reported. Nobody has checked the shelf.

Three of the listed medicines — oxytocin, magnesium sulphate and misoprostol — are administered by clinic staff during delivery rather than collected by patients. They are included as a signal of whether a facility is equipped for a safe delivery, not as something to request at the counter.

- **Live, real clinics:** https://salif-xi.vercel.app. The front page explains Salif with a short animation; the app itself is at https://salif-xi.vercel.app/app/
- **Demo for judges:** https://salif-demo.vercel.app. Two made-up clinics, labelled "Demo data" on every screen. The code for Sample Clinic North is `TEST-2345`; it works only on the demo site.
- **Write-up:** [`docs/write-up.md`](docs/write-up.md)

| Find a clinic | A clinic's stock card | USSD simulator |
|---|---|---|
| ![Find screen, demo data](docs/screens/find.png) | ![Sample Clinic North, demo data](docs/screens/clinic.png) | ![USSD simulator](docs/screens/ussd.png) |

Screenshots are from the demo site.

## For judges: try it in 3 minutes

Use a phone, or a narrow browser window. Nothing to install.

Start on the front page, https://salif-xi.vercel.app: a 30-second animation shows the whole idea.

**On the demo site** (https://salif-demo.vercel.app/app/, made-up clinics and reports):

1. **Every report shows its age.** Oxytocin is selected. Sample Clinic North reported it in stock 2 hours ago: a sharp stamp. Sample Clinic South reported it running low 4 days ago: the stamp is faded and says "may have changed". The bar under each row fills as a report gets older.
2. **Old reports are never shown as current.** Choose Tetanus vaccine: Sample Clinic North's report is 12 days old, so it only shows its date, under "Not confirmed recently". Choose Paracetamol: Sample Clinic North says "No report yet".
3. **One clinic's stock card.** Tap Sample Clinic North to see all 8 medicines, each with its own age.
4. **Send a report as clinic staff.** On Sample Clinic North, tap "Update stock", enter the code `TEST-2345`, mark a medicine and send. The new stamp lands on the card at once. Try a wrong code too: it is refused. The demo resets itself now and then, so your report may be gone later.
5. **Phones without data.** Tap "About Salif and its limits", then "Try the USSD simulator". It's labelled as a simulator: Salif has no live phone code.
6. **Offline.** Load the site, then turn off your connection and reload. Salif still opens and says when its saved copy is from.

**On the live site** (https://salif-xi.vercel.app/app/, the 65 real clinics from GRID3):

- Stock comes only from clinics that agreed by phone to be published. A clinic without a report says "No report yet"; that is the real state, not an error.
- To see the staff form without changing anything, open any clinic and tap "Try it". It runs in practice mode with the code `PRACTICE`, and nothing is saved.
- Demo codes don't work here, and the sample clinics don't exist here.

**The code:** every rule above has automated tests. GitHub runs them on every change: the Tests badge at the top links to the latest run. To run them yourself: `npm install` then `npm test` (instructions below). Design decisions are in [`docs/architecture.md`](docs/architecture.md) and [`docs/design.md`](docs/design.md).

## Run it locally

Needs Node 22. No database server is needed: local work uses an in-process Postgres (PGlite) in `.data/`.

```sh
npm install
npx tsx scripts/db-setup.ts      # 65 facilities, 8 medicines, 0 hidden
npm run dev:api                  # API on http://localhost:3000
npm run dev:web                  # app on http://localhost:5173
npm test
```

To try it with the two test clinics and every kind of report: `npx tsx scripts/demo.ts`, then `npm run dev:demo` and `npm run dev:web`.

## How it is built

- `shared/`: the rules both sides use, including the single `describeStatus` that writes every status sentence. The phone recalculates ages itself, so an app left offline for days never says "today".
- `server/`: a Web-standard `Request → Response` API over Postgres, served by Node locally and as one Vercel Function live (`api/index.ts`).
- `web/`: a React app. The clinic list is built in, so it opens with the API down; the latest reports are saved on the phone.

API: [`docs/api.md`](docs/api.md). Architecture and failure behaviour: [`docs/architecture.md`](docs/architecture.md). Screen design: [`docs/design.md`](docs/design.md).

## Hosting, at no cost

Web and API on Vercel's free Hobby plan; Postgres on Neon's free plan. Set `DATABASE_URL` (Neon's pooled connection string) and `SALIF_LIVE=1` in the Vercel project settings. Local scripts reach the live database only with `--remote --yes`.

## Data

Clinic names and locations: GRID3 Nigeria Health Facilities, version 4.0 (October 2026), public primary facilities in Chikun LGA. Some locations are flagged by GRID3 as approximate, and the app says so. Stock reports come from clinic staff or from phone calls to clinics that agreed to be published. Call logs and staff phone numbers stay in `private/`, which is never committed. No patient data is collected.

## Credits

GRID3 Nigeria Health Facilities v4.0. React, Vite, TypeScript, Vitest, node-postgres, PGlite and tsx. Hosted on Vercel and Neon free plans. Built with Claude Code (Anthropic).

## Licence

MIT. See [LICENSE](LICENSE).
