# Divagram

**Decisions, worked out.** Test a purchase, a job offer or a move against your real finances *before* you commit.

<p align="center">
  <img src="docs/media/demo.gif" width="880" alt="A demo profile switches between monthly and yearly totals, then opens goals, purchase planning and relocation.">
</p>

## Quick start (one command)

```bash
npm install
npm start          # builds the client and serves everything on http://localhost:4000
```

Open the page and choose **Load the demo profile**. No database, API key or account is needed (MongoDB is optional).

## Vercel demo

The Vercel deployment serves the app and its API together. Its serverless API runs the same financial and relocation engines as the local server and starts with Ananya's synthetic demo profile plus the bundled relocation data, so the decision and relocation tools work without an external database. The serverless demo store is temporary: profile edits can reset when Vercel starts a fresh function instance. Configure MongoDB for durable saved profiles.
For development with hot reload use `npm run dev` (web on :5173, API on :4000).

## Why it is different

- **Deterministic and explainable.** No LLM, no black box. Every number traces to a visible formula and every verdict says *why*.
- **One financial model, everywhere.** A purchase, a job offer and a relocation are all scenario overrides on the same profile, so each one shows its effect on your budget, emergency reserve and goals together.
- **Honest about uncertainty.** Costs are ranges, location data carries an evidence status, "unknown" is never presented as "safe", and projections are labelled hypothetical.
- **Hard constraints before ranking.** An option that breaks your rent cap or savings floor is excluded, not merely scored lower.

## 3-minute demo script

The demo follows **Ananya**, 23, from Etawah (a tier-3 town in UP). She earns ₹20,000 a month and spends very little because she lives with her parents. She has an offer of **₹50,000 a month in hand at an office in Dwarka, Delhi**. Should she live near the office, or in Palam and commute?

1. **Overview** (30s): today's life at home: ₹20,000 income, ₹2,000 of her own costs, 60% saved, three goals (laptop, certification, scooty).
2. **Decision Center → Job offers** (40s): "Stay in Etawah" vs "Dwarka offer": money left after rent, travel and the one-off cost of moving, and how fast the move pays for itself.
3. **Smart Relocation** (80s): opens on Dwarka vs Palam side by side. For each: rent range (PG or 1 BHK), metro/bus fare, commute time one way and **hours a month on the road**, upfront cash (deposit and broker), goals that slip, and a safety rating (Safe / OK / Not so safe) with the reasons, and a short checklist to do in person before signing.
4. **Goals / Investment** (30s): how the new salary changes which goals are on track.

---

A personal financial decision and smart relocation platform. Divagram evaluates options (a purchase, a job offer, a move), calculates the consequences against your own finances, explains the trade-offs, and updates your plan when circumstances change.

**All intelligence is deterministic TypeScript.** There is no AI API, LLM, ML model, vector database or paid service anywhere in the project.

Stack: React + TypeScript + Vite + Tailwind + Recharts (client); Node + Express + TypeScript + Zod (API); MongoDB + Mongoose (storage); Vitest + Supertest (tests).

## Run it locally

Requirements: Node 20+ and npm 9+. MongoDB is optional (see below).

```bash
npm install                     # installs both workspaces
cp server/.env.example server/.env
npm run dev                     # API on :4000, web app on :5173
```

Open http://localhost:5173 and choose **Load the demo profile**.

### Storage: MongoDB or the local fallback

| Setting in `server/.env` | Result |
| --- | --- |
| `MONGODB_URI=mongodb://127.0.0.1:27017/divagram` | Uses MongoDB (local `mongod` or a free Atlas cluster). Locations are seeded on first start. |
| `MONGODB_URI=` (empty) or MongoDB unreachable | Falls back to a JSON file store at `server/.data/profiles.json`. Locations are read from `server/src/data/relocation-seed.json`. The app is fully functional. |

### Environment variables (`server/.env`)

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `4000` | API port |
| `MONGODB_URI` | empty | MongoDB connection string |
| `DATA_STORE` | `mongo` if a URI is set, else `file` | Force `mongo` or `file` |
| `CLIENT_ORIGIN` | any | Allowed browser origin for CORS |

The client uses a Vite proxy, so it needs no env file. To point it at another API host set `VITE_API_TARGET` when running `npm run dev -w client`.

### Seeding

```bash
npm run seed                    # seeds locations (Mongo) and the demo profile
npm run seed:generate -w server # regenerates src/data/relocation-seed.json from scripts/generate-relocation-seed.mjs
```

## Tests and type checks

```bash
npm test                        # Vitest: engines + Supertest API tests
npm run typecheck               # tsc for server and client
```

## Project structure

```
client/src
  App.tsx                    routes; each page loads on demand
  components/
    ui.tsx + ui/             the UI kit, one component per file (Select, Segmented, Tabs, Chip, Notice, KpiCard, ProgressBar...)
    shell/                   app shell: Sidebar, Header, nav config
    Layout.tsx, NeedsProfile.tsx, icons.tsx, ErrorBoundary.tsx
  pages/                     one file per page; bigger pages keep their parts in a folder
    decisions/               Purchase, Job offers, Debt tabs
    relocation/              Choice detail, safety rating, shared types
    investment/              Where to put money, past data, simulator
  features/ProfileContext    the active profile and period
  services/                  API client and number formatting
  theme/charts.ts            every chart colour in one place
  styles/index.css           design tokens (colours, fonts) as CSS variables
server/src
  routes/                    one module per area (profiles, planning, decisions, relocation, investment) + shared context
  engines/                   the decision maths, pure functions
  domain/, validators/, repositories/, models/, data/
```

Both TypeScript projects run with `noUnusedLocals`, so dead code fails the type check.

## The four engines

All live in `server/src/engines` as pure functions (inputs in, structured results out). They never touch the database or UI.

1. **Financial Decision** (`financial-decision/`): budget, emergency-fund target, EMI and amortisation, avalanche/snowball payoff, purchase advisor, job-offer comparison.
2. **Adaptive Planning** (`adaptive-planning/`): transparent rules (`rules.ts`), the four distinct savings numbers (`savings-plan.ts`), weighted spending allocation (`spending.ts`).
3. **Smart Relocation** (`relocation/`): affordability, ranged costs, hard constraints before ranking, explainable normalised ranking, separate evidence handling.
4. **Investment Planning** (`investment-planning/`): goal requirements, one shared allocation across all claims on savings, future-value projections, risk-band assessment.

`scenario-simulator/` ties them together. `computeFinancialState(profile)` is the single entry point every page uses. `runScenario(profile, overrides)` clones the profile, applies hypothetical overrides, recomputes everything, diffs against the baseline and explains the change. Purchases, job offers and relocations are all expressed as scenario overrides, so a relocation reaches the budget, reserve and goals through the same calculation. The saved profile is never mutated.

### Formulas and assumptions

- **Budget:** `income = take-home + additional`; `available = income - essentials - family support - required debt payments`; `remaining = available - savings target`. Negative values are reported, never hidden. Variable income is tracked but excluded from income.
- **Emergency fund:** target months = 3 base, +1 for dependants (+2 for three or more), +1 moderately / +2 variable income, +1 if debt payments exceed 30% of income; target = months x monthly obligations. All values are configurable.
- **EMI:** `P r (1+r)^n / ((1+r)^n - 1)`, `r = annual% / 1200`; `P / n` at 0%. Invalid tenure, rate or principal throws a `DomainError` (HTTP 422/400).
- **Goal contribution (end-of-month):** `need = target x (1+inflation)^(months/12) - current x (1+r)^n`; `C = need x r / ((1+r)^n - 1)`, or `need / n` at zero return. Overdue goals are spread over 12 months (configurable) instead of dividing by zero.
- **Shared allocation:** one monthly pool = `min(savings target, available)`. Funded in rank order: upcoming bills, emergency reserve (capped at 40% of the pool, 70% if coverage is under one month), then goals by priority and deadline. Lower-ranked goals are shown as delayed or unfunded, with alternatives (move deadline, reduce target, find more per month) that are only applied when you choose.
- **Future value:** `FV = P (1+r)^n + C ((1+r)^n - 1) / r`, `r = annual% / 12`; `P + C n` at zero return.
- **Risk band:** the lowest cap among horizon, tolerance, capacity (reserve, income stability, debt), deadline flexibility and liquidity. A long horizon never overrides a thin reserve. It is a band, not a product.
- **Relocation:** a relocation replaces only housing, utilities, groceries and transport; insurance, healthcare, education and other essentials continue, so nothing is double counted. Costs are ranges; hard constraints use typical (mid) values; refundable deposit is separate from non-refundable costs. Ranking uses min-max normalised scores with configurable weights; a criterion with no data is dropped and weights renormalised rather than scored.
- **Where to invest (generic options):** Bank FD/RD, PPF, gold (ETF or fund), a Nifty 50 index fund through a monthly SIP, and flexi-cap mutual funds through a SIP. Each is judged against the goal's timeline and the risk band: an option is "not for this goal" when the goal is closer than the option usually needs (FD 0, gold 3 years, index SIP 5 years, flexi-cap 7 years, PPF locked 15 years) or when its risk is above the band. No specific fund, scheme or share is ever named.
- **Past data (official):** Nifty 50 and gold are yearly averages (April to March) from the RBI Handbook of Statistics on Indian Economy (Tables 181/184 and 38); FD returns use RBI's weighted average term deposit rate (Table 62); inflation is CPI. The page shows what ₹1 lakh once, or the goal's monthly amount as a SIP, would have become from 2015-16 to 2024-25. Averages hide falls inside a year, so each option also states its worst stretch (for example the Nifty 50's 38% fall in early 2020).
- **Safety:** each area is rated Safe, OK or Not so safe with reasons; the rating is a ranking criterion (Safe 1, OK 0.55, Not so safe 0) and can be used as a hard filter.

## API

All under `/api`. Errors always look like `{ "error": { "code", "message", "details?" } }`: 400 validation, 404 not found, 422 domain rule.

| Method and path | Purpose |
| --- | --- |
| `GET /health` | Status and active store |
| `GET/POST /profiles`, `POST /profiles/demo` | List, create, create demo |
| `GET/PUT/DELETE /profiles/:id` | Retrieve, update, delete a profile (with recalculated state) |
| `GET /profiles/:id/overview` | State, ledger, goal progress, next actions |
| `GET /profiles/:id/budget` | Budget, emergency fund, savings plan |
| `GET /profiles/:id/emergency-fund` | Reserve target and coverage |
| `GET/PUT /profiles/:id/spending-plan`, `POST .../preview` | Spending allocation (persisted / live preview) |
| `GET/POST /profiles/:id/goals`, `PUT/DELETE .../goals/:goalId` | Goals with the shared allocation plan |
| `POST /profiles/:id/purchase/analyze` | Purchase advisor |
| `POST /profiles/:id/job-offers/compare` | Job-offer comparison |
| `POST /debt/emi` | EMI, tenure comparison, prepayment (stateless) |
| `POST /profiles/:id/debt/analyze` | Avalanche vs snowball for the profile's debts |
| `POST /profiles/:id/scenarios/run` | Hypothetical scenario vs baseline |
| `GET /locations`, `/locations/meta`, `/locations/:id` | Location intelligence records (filters: `city`, `q`, `dataStatus`) |
| `POST /profiles/:id/relocation/affordability` | Maximum affordable living cost |
| `POST /profiles/:id/relocation/rank` | Constraint filtering and ranking |
| `POST /profiles/:id/relocation/evaluate` | One neighbourhood and type through the scenario engine |
| `POST /investment/project` | Hypothetical projection (stateless) |
| `POST /profiles/:id/investment/plan` | Goal feasibility, projections and risk band |

## Data and limitations

- **Relocation coverage.** 79 neighbourhoods and 33 office hubs across Delhi NCR (Delhi, Gurugram, Noida, Ghaziabad, Greater Noida), Bengaluru, Pune and Hyderabad. People can live anywhere in a region and work at any hub in it, so a Delhi resident can be matched to a Gurugram or Noida office. Commute time and monthly travel cost are calculated per hub from distance, peak-hour speeds and metro access, with hand-tuned routes where it matters (for example Palam to Dwarka). Rents are typical ranges.
- **Safety rating.** Each neighbourhood is rated Safe, OK or Not so safe, with the reasons (lighting, footfall late in the evening, transport, isolation). It feeds the ranking through the Safety weight, and "Hide areas rated not so safe" removes those areas entirely.
- **No tax engine.** Job-offer take-home is entered by you, or derived from a tax rate you supply. CTC alone is not converted.
- **Projections are hypothetical** constant-return calculations and ignore volatility, tax and fees unless stated. They are not advice or a product recommendation.
- Single local user: there is no authentication; profiles are selected in the UI.
- No live weather, air-quality or flood data.
