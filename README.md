# Rent Roll Ops

A rent roll viewer + KPI dashboard for a 3-property, 150-unit multifamily
portfolio, built for the property-management take-home assessment.

See **[DESIGN.md](./DESIGN.md)** for the full write-up of decisions and
rationale (data model, architecture, KPI formulas, state management, why
things are split the way they are). This README is just setup + a summary.

## Quick start

Requires **Node.js 20+** and **npm**. Works the same on macOS, Linux, and
Windows (PowerShell or WSL) — everything below is a plain `npm`/`node`
command, no shell-specific syntax.

```bash
npm install       # installs root, server, and client (npm workspaces)
npm run dev        # runs the API (port 4000) and the React app (port 5173)
```

Then open **http://localhost:5173**.

`npm run dev` runs both processes concurrently in one terminal (prefixed
`[server]` / `[client]`). To run them separately instead:

```bash
npm run dev:server   # API only, http://localhost:4000
npm run dev:client   # React app only, http://localhost:5173 (proxies /api to :4000)
```

The rent roll dataset is already generated and checked in at
`data/rent_roll.csv`. To regenerate it (it's deterministic — same output
every time):

```bash
npm run generate-data
```

## What's here

Three properties, 150 units, 89 daily snapshots (Dec 3, 2024 – Mar 1, 2025):

| Property | Units |
|---|---|
| Maple Court Apartments | 50 |
| Riverside Commons | 60 |
| The Hawthorne | 40 |

- **KPI dashboard** — average rent, occupancy rate (day-weighted), move-ins,
  move-outs, each broken out by property, over a selectable date range
  (presets + custom). Plus a trend chart comparing properties across the
  full period, with a table-view fallback.
- **Rent roll table** — filter by property/status, search by resident or
  unit number.
- **Three actions**, all live/session-based (see below): move-in, move-out,
  bulk rent increase (flat amount or %), each with validation.

## A note on the data

The assessment references a provided `data/rent_roll.csv` — it wasn't
actually included, so I generated one (`scripts/generate-data.mjs`, seeded
and deterministic) rather than block on it. It simulates realistic lease
histories back to 2019 so the Dec–Mar window has genuine move-ins,
move-outs, and lease-anniversary rent increases already in it, instead of
every unit looking freshly leased. Details and the exact schema are in
DESIGN.md §1/§3.

## How the live actions work

Move-in, move-out, and rent-increase are **session-only** — they update
in-browser state (persisted to `localStorage` so a refresh doesn't lose
your changes) rather than writing back to the CSV or a database, per the
assessment's own allowance that actions don't need backend wiring. Click
**"Reset demo data"** in the header to discard session changes and go back
to the original snapshot.

Under the hood: the historical CSV data is treated as immutable, and only
the *last* day (Mar 1, 2025 — "today" for the app) is mutable. Every KPI is
computed by reading that last day from the live (editable) state instead of
the static CSV row — so performing an action moves the KPIs immediately.
Full explanation in DESIGN.md §5/§6.

## Project structure

```
data/rent_roll.csv        generated dataset (see scripts/generate-data.mjs)
scripts/generate-data.mjs  deterministic dataset generator
server/                    Express API (GET /api/rent-roll)
client/                    React app (Vite)
  src/context/             RentRollDataContext (historical, immutable)
                            LiveRentRollContext (live units, reducer, localStorage)
  src/utils/kpi.js          KPI math (pure functions)
  src/utils/validation.js   action validation rules
  src/components/           UI
DESIGN.md                  design decisions and rationale
```

## Testing notes

Verified manually in a real browser (Chromium via Playwright) end-to-end:
loading the dashboard, filtering the rent roll, moving a resident in,
moving a resident out, applying a bulk rent increase, and reloading to
confirm `localStorage` persistence and that KPIs reflect session actions —
in both light and dark color schemes. No automated test suite is included;
given the time box, manual end-to-end verification of the three actions and
the KPI math took priority over test scaffolding (see Follow-ons).

## Out of scope / follow-ons

Being upfront about what isn't here, given the time box (also in
DESIGN.md §9):

- No automated test suite (unit tests for `utils/kpi.js` would be the
  highest-value first addition — it's pure functions, easy to test).
- Actions are session-only, not persisted server-side — there's no
  `POST`/`PATCH` API or database.
- No auth.
- No pagination/virtualization on the rent roll table — fine at 150 rows,
  would matter at real-world scale (buildings up to 1,000 units).
- Only 3 of the 5 possible actions are implemented (move-in, move-out,
  bulk rent increase) — "add a new unit" and "transfer between units" were
  left out; transfer is effectively a move-out + move-in against two units,
  so it'd reuse most of the existing plumbing.
- No undo/redo on session actions.
