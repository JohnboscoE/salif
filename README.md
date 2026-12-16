# Salif

Check before you travel. Salif shows which public primary health clinics in Chikun Local Government Area, Kaduna State, Nigeria, last reported having 8 essential medicines, and how long ago each report was made.

A report is shown as the clinic reported it. Nobody checks the shelf, and stock can change the same day, so every status carries its age: under 48 hours is fresh, 48 hours to 7 days may have changed, and anything older is shown only as dated history. A clinic that has never reported says "No report yet". If reports cannot be loaded, the app says "Couldn't load stock reports" instead, and never confuses the two.

Salif does not give medical advice. In an emergency, go to the nearest hospital.

- **Live, real clinics:** https://salif-xi.vercel.app
- **Demo for judges:** https://salif-demo.vercel.app. Two made-up clinics, labelled "Demo data" on every screen. The code for Test Clinic A is `TEST-2345`; it works only on the demo site.
- **Write-up:** [`docs/write-up.md`](docs/write-up.md)

| Find a clinic | A clinic's stock card | USSD simulator |
|---|---|---|
| ![Find screen, demo data](docs/screens/find.png) | ![Test Clinic A, demo data](docs/screens/clinic.png) | ![USSD simulator](docs/screens/ussd.png) |

Screenshots are from the demo site.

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
