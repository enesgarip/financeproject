# Denge

<img src="public/icon.svg" width="64" height="64" alt="Denge app icon" />

**English** · [Türkçe](README.tr.md) · [Documentation index](docs/README.md)

**Follow spending, account balances and upcoming payments in one place.**

Denge is a Turkish-language personal finance app for one person. It brings bank
accounts, cash, credit cards, loans, personal debts and planned payments into a
single monthly view. You can see what you spent, which bills are still due and
how much cash may be available at the end of the month.

`React · TypeScript · Supabase · PWA` · Turkish lira · Turkish interface

![Denge](docs/screenshots/v2/desktop.png)


## Daily review

Open the bell on Today to [review pending items](https://financeproject-kappa.vercel.app/?bolum=bildirim). Marking an item reviewed or postponing it for a day leaves balances unchanged. The Development tab suggests improvements from repeated issues and seven days of usage. Saved notes stay in this browser.

[Optional Codex tasks](docs/DEVELOPMENT_AGENT.md) use fixed public templates. Only the repository owner can trigger a configured run. Results require manual review.

On an already loaded page, untagged manual credit card purchases can wait for reconnection. Keep the tab open until the queue clears. Before deleting assets you can download an unencrypted JSON backup. Store it privately. Restoring replaces the full supported dataset.

## Find what you need

| Section | Tasks |
| --- | --- |
| **Bugün** | Review projected cash, upcoming payments and shortfalls. Choose two favorite shortcuts. |
| **Hesaplarım** | Manage accounts, cards, statements, pending charges, personal debts and loans. |
| **Hareketler** | Search transactions, track refunds and compare spending across periods. |
| **Planım** | Track bills, collections, salary, budgets and savings goals. |
| **Portföyüm** | Review asset allocation, gold, stocks and vehicle costs. |

Use the menu to find screens by name, change themes, check data and manage backups. [User guide in Turkish](docs/DENGE_V2.md)

Denge supports home-screen installation, an offline app shell and Web Push.
Card and bill matching uses SMS processing and statement imports where
supported. DenizBank and Yapı Kredi statement parsing runs in the browser,
with a Gemini fallback for unsupported formats. Monthly card instructions
show the matched billing month, bank transaction date and amount. Plans paid
by hand keep their recording action.
See the interface and route guides for implementation details.
[UI architecture](docs/UI_ARCHITECTURE.md) · [Route map](docs/PROJECT_CONTEXT.md#route-model)

## Screenshots

[Current gallery with synthetic data](docs/DENGE_V2.md).

| Bugün | Planım | Portföyüm |
| --- | --- | --- |
| ![Bugün](docs/screenshots/v2/today.png) | ![Planım](docs/screenshots/v2/plan.png) | ![Portföyüm](docs/screenshots/v2/portfolio.png) |

## Privacy & security

> - Finance records are stored in **your own Supabase project**. Using the AI
>   assistant sends your question and a financial summary to Google Gemini;
>   AI receipt/statement parsing sends the selected content through an Edge Function.
> - Row Level Security (RLS) on every table: policies scope financial records to
>   the signed-in account.
> - Only the **anon key** ever reaches the client; the **service role** key is
>   never shipped to it.
> - Frontend filtering is never trusted — authorization is enforced in the
>   database.

## Money model (the foundation of trust)

The most critical thing in a finance app is monetary precision. Denge stores
money as `numeric` in the database and as **signed integer kuruş** (the Turkish
cent) in the ledger tables; every rounding/comparison on the JS side goes
through a single core (`src/utils/money.ts`). The big monetary figures — card
debt, bank balance, loan summary, card-debt breakdown — are either derived
from events or protected by database triggers at write time, so inconsistency
becomes mathematically impossible. Corrections never rewrite history; they are
appended as **reversal entries** (append-only).

## Architecture

Layer boundaries are enforced with ESLint; the UI can never see Supabase
directly:

```
domain   → src/utils/*              Pure calculation/business rules. Heavily tested.
data     → src/data/repositories/*  The only Supabase contact. Returns Result<T>.
app      → src/app/*                TanStack Query use-case hooks.
ui       → src/pages, components    "Dumb" presentation layer.
services → src/services/*           RPC wrappers.
lib      → src/lib/*                supabase client, error logging, external clients.
```

**Tech:** React 19 · TypeScript · Vite 7 · Tailwind CSS v4 · TanStack Query ·
React Router v8 · Supabase (Postgres + Auth + Edge Functions) · Google Gemini
(receipt/statement parsing + AI assistant, edge-only) · Vercel (+ Analytics) ·
PWA.

There is no remote error-tracking service (Sentry was removed on 2026-08-19):
crashes and errors are tracked in-app via `AppErrorBoundary` plus a dedicated
`client_errors` table under RLS.

## Getting started

```bash
npm ci

npm run dev            # Connects to production Supabase (.env.local required)
npm run dev:local      # Local Supabase (docker) + Vite — never touches production
npm run dev:local:stop # Stops the local Supabase docker
npm run db:seed:local  # Resets the local DB + loads demo data
```

1. Create a Supabase project (or use `npm run dev:local` for local
   development).
2. Apply the migrations under `supabase/migrations/*` with the CLI.
3. Copy `.env.example` to `.env.local` and fill in the values:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`

Local demo login: `t@t.com / password123` (run `npm run db:seed:local` first;
valid only on the local docker).

Before calling a change "done" (the exact local mirror of the CI quality gate —
lint + tests with coverage + dependency audit + build + bundle budget + edge
type check):

```bash
npm run verify
```

For an end-to-end smoke test, `npm run test:e2e` (Playwright) can be run
separately.

For quicker local feedback, `npm run test:changed` runs repository guards plus
tests affected by changes against the local `origin/main` ref. Keep that ref
current. It does not replace `verify`: full unit/coverage commands and CI still
require all tests and the Node-based file guards (`npm run test:guards`).

## Deploy

A merge into protected `main` starts production deployment (GitHub Actions →
Vercel). Lint, coverage and dependency audit run in parallel with the single
production build and staged upload. The required **Lint and Build** check
aggregates both results. CLI/lint/TypeScript caches reduce repeated work;
Lighthouse starts when the PR build is ready.

Required database and edge checks must succeed before release; migrations
require an encrypted backup. The staged artifact is promoted after all required
gates pass, with automatic frontend rollback when the production `/login` smoke
fails. Each workflow includes a duration report. Details:
[`docs/PIPELINE.md`](docs/PIPELINE.md) (Turkish).

Runtime loading, cache freshness and measured navigation improvements:
[`docs/APP_PERFORMANCE.md`](docs/APP_PERFORMANCE.md) (Turkish).

## Contributing & AI agents

This repository is documented for working with AI agents (Claude Code, Codex).
When starting a session, read
[`docs/AI_CONTEXT_INDEX.md`](docs/AI_CONTEXT_INDEX.md) first — it gives the
cheapest task-based reading route and the topic→file table. The canonical
rules live in [`CLAUDE.md`](CLAUDE.md), and the domain + table + route map in
[`docs/PROJECT_CONTEXT.md`](docs/PROJECT_CONTEXT.md). Project documentation is
in Turkish.

## License

[MIT](LICENSE) © Enes Garip
