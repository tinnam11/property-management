# Design Doc — Rent Roll Ops

A rent roll viewer + KPI dashboard for multifamily property managers, built for the
take-home assessment. This doc records the decisions before the code, so the "why"
survives independently of the diff.

## 1. Assumptions

The assessment references `data/rent_roll.csv` as a provided file, but no such file
exists in this repo. Rather than block on it, I generated a synthetic 90-day rent roll
(`scripts/generate-data.mjs` → `data/rent_roll.csv`) that mimics a real one: 3
properties, 150 units, staggered lease histories going back to 2019 so that move-ins,
move-outs, and annual rent increases actually fall inside the Dec 3, 2024 – Mar 1, 2025
window instead of every unit looking freshly leased. Names are synthetic. The generator
is seeded (deterministic) and checked in, so the dataset is reproducible and the logic
is auditable rather than a black box.

Three properties, distinct enough to make property comparisons meaningful:

| Property | Units | Character | Rent band |
|---|---|---|---|
| Maple Court Apartments | 50 | garden-style, studio–2BR | $1,100 – $1,650 |
| Riverside Commons | 60 | mid-rise, 1BR–3BR | $1,400 – $2,200 |
| The Hawthorne | 40 | high-rise, 1BR–PH | $1,800 – $3,200 |

## 2. Architecture

```
┌─────────────────┐        GET /api/rent-roll        ┌──────────────────┐
│  React (Vite)   │ ───────────────────────────────▶ │  Express API      │
│  client/        │ ◀─────────────────────────────── │  server/          │
│                 │        JSON rows                  │  reads + parses   │
└─────────────────┘                                    │  data/rent_roll.csv│
        │                                              └──────────────────┘
        │ localStorage
        ▼
  session actions
  (move-in / move-out / rent increase)
```

Plain Node/Express and plain React (JS, not TS) — the CSV parsing and KPI math are
the interesting parts of this exercise, and I'd rather spend the time budget there
than on build tooling. No server-side database: the CSV is the system of record for
history, and session actions live in the browser (per the assessment's own allowance
that actions don't need backend wiring).

**Why not just fetch once and keep everything in one blob of component state?**
Because the two things the dashboard needs — "what happened over the last 90 days"
and "what does the roll look like right now, including the change I just made" — have
different mutability. Conflating them means either mutating history (wrong) or
recomputing trends from a mutated table (fragile). See §4.

## 3. CSV schema

One row per unit per day (a true daily snapshot, matching how the prompt describes a
rent roll):

| Column | Notes |
|---|---|
| `snapshot_date` | ISO date, one of the 89 days in range |
| `property_id`, `property_name` | |
| `unit_id`, `unit_number` | |
| `unit_type` | e.g. `1BR/1BA` |
| `square_feet` | |
| `market_rent` | current asking rent for the unit; set even when vacant |
| `status` | `occupied` \| `vacant` |
| `resident_name` | blank when vacant |
| `monthly_rent` | actual contract rent; blank when vacant |
| `lease_start_date`, `lease_end_date` | current lease term; blank when vacant |
| `move_in_date` | start of the current tenancy; blank when vacant |
| `move_out_date` | set only on vacant rows — the date the *previous* tenant left |

Move-in/move-out events are derived by diffing `status` across consecutive days per
unit, not by re-reading `move_in_date` on every row (that field is constant across a
whole tenancy and would over-count if summed naively).

## 4. API

Single endpoint, intentionally minimal:

- `GET /api/rent-roll` → `{ asOfDate, properties: [...], rows: [...] }`

`rows` is the full 89-day snapshot (~13.5k rows for 150 units) as JSON. That's small
enough to ship in one response and filter/aggregate client-side — no pagination or
query params needed for a dataset this size, and it keeps the KPI math (which needs
to scan ranges of days) simple to write and to review.

## 5. State management

Two layers, kept deliberately separate:

- **Historical snapshots** (`rentRoll.rows`) — immutable, fetched once, feeds the
  trend charts and the date-range KPI calculations. Never mutated.
- **Live state** (`LiveRentRollContext`, a `useReducer`) — one row per unit,
  initialized from the *last* day of the historical data (Mar 1, 2025 — treated as
  "today" for the app, independent of the real calendar). This is what the table
  renders and what `MOVE_IN` / `MOVE_OUT` / `INCREASE_RENT` actions dispatch against.
  Every action also appends an event `{type, unitId, propertyId, date}` to a session
  event log. Both the live unit rows and the event log persist to `localStorage`
  (namespaced by a dataset checksum) so a page refresh doesn't erase a demo.

"This month's move-ins/move-outs" on the live dashboard = historical transitions in
March (there are none past Mar 1 in the source data) unioned with session events —
so performing a move-in during a review immediately moves the KPI, which is the
point of the interactive demo.

## 6. KPIs

Computed for a user-selected date range (default: full 89-day range), per property
and totaled:

- **Average rent** — mean `monthly_rent` across occupied units, as of the range's
  end date.
- **Occupancy rate** — `Σ(days occupied per unit) / (unit_count × days_in_range)`,
  per the spec's own worked example. This is why the daily-grain data matters: it's
  a straight sum over snapshot rows, no interval math against lease dates needed.
- **Move-ins / move-outs** — count of status transitions (vacant→occupied /
  occupied→vacant) whose date falls in the range, deduped per unit per day.

Trend chart plots occupancy rate and average rent per property across the 89 days,
so "compare properties over time" (called out in the prompt) is a first-class view,
not just a snapshot table.

## 7. Actions implemented

Chose three, since two similar ones (move-in, move-out) plus one that exercises
different state (bulk rent increase) shows more range than three similar ones:

1. **Move-in** — pick a vacant unit → name, move-in date, monthly rent.
   Validation: name required; rent > 0 and within 50–200% of the unit's
   `market_rent` (soft-warn outside that, hard-block at 0 or negative); date
   required, not before the unit became vacant.
2. **Move-out** — pick an occupied unit → move-out date. Validation: date required,
   must be ≥ that resident's move-in date, cannot be in the future relative to the
   app's "today."
3. **Rent increase** — select one or more occupied residents → new amount or %
   increase, applied in bulk. Validation: result must exceed current rent (increases
   only); % capped at 50 to catch fat-finger entry; flags (not blocks) increases
   that push a unit's rent more than 20% above its own `market_rent`.

## 8. UI layout

- **KPI row** — 4 cards (avg rent, occupancy, move-ins, move-outs), each showing
  the total and a per-property breakdown; date-range picker above the row drives
  all four.
- **Trend section** — small multiples / grouped chart comparing properties over
  the 89-day window.
- **Rent roll table** — live state; filter by property, status, search by
  resident/unit; row actions (Move Out / Increase Rent) or an empty-state
  "Move In" affordance on vacant rows.
- **Modals** for the three actions, sharing one validation pattern.

## 9. Out of scope / follow-ups

Given the time box, explicitly not doing: server-persisted writes (actions are
session-only, per the assessment's own allowance), auth, pagination/virtualization
(dataset is small enough not to need it), unit-add action (picked the 3 above
instead), and undo/redo on actions (would be the natural next feature on top of the
reducer).
