# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **Frontend**: React + Vite, TailwindCSS, shadcn/ui, lucide-react, react-hook-form, recharts

## Application: Système de Facturation (FacturoPro)

A full-stack professional billing management system in French.

### Features
- **Dashboard** — KPI stats, recent invoices, quick actions, low-stock alerts
- **Clients** — CRUD with purchase history and totals
- **Articles/Services** — Product catalog with stock tracking, TVA rates, categories
- **Invoices** — Full lifecycle management (Brouillon → En attente → Payée/Annulée)
  - Auto-generated invoice numbers: FAC-YYYY-NNNN
  - Locked invoices (paid/pending) cannot be edited
  - Credit notes (Factures d'avoir): AV-YYYY-NNNN
  - Stock auto-deducted when invoice moves to pending/paid
  - Block creation when stock = 0
- **Print View** — Clean HTML print-ready invoice layout (opens at /api/invoices/:id/print)
- **CSV Export** — Sales data export at /api/exports/sales

### Business Rules
- Invoice statuses: draft → pending → paid | cancelled
- Once "paid" or "pending": invoice is locked (immutable)
- Credit note instead of editing locked invoices
- Stock deducted on first status transition from draft to active

## Structure

```text
artifacts-monorepo/
├── artifacts/              # Deployable applications
│   ├── api-server/         # Express API server
│   └── facturation/        # React + Vite frontend (billing app)
├── lib/                    # Shared libraries
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   └── db/                 # Drizzle ORM schema + DB connection
├── scripts/                # Utility scripts
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── tsconfig.json
└── package.json
```

## Database Schema

- `clients` — Client contact information
- `articles` — Product/service catalog with pricing and stock
- `invoices` — Invoice header (numero, statut, totals, dates)
- `invoice_lines` — Invoice line items with calculated amounts

## TypeScript & Composite Projects

Every package extends `tsconfig.base.json` which sets `composite: true`. The root `tsconfig.json` lists all packages as project references.

- **Always typecheck from the root** — run `pnpm run typecheck`
- **`emitDeclarationOnly`** — only emit `.d.ts` files during typecheck
- **Project references** — when package A depends on package B, A's `tsconfig.json` must list B in its `references` array

## Root Scripts

- `pnpm run build` — runs `typecheck` first, then recursively runs `build` in all packages that define it
- `pnpm run typecheck` — runs `tsc --build --emitDeclarationOnly` using project references

## Packages

### `artifacts/api-server` (`@workspace/api-server`)

Express 5 API server. Routes: clients, articles, invoices, exports, dashboard.

- Entry: `src/index.ts`
- App setup: `src/app.ts`
- Routes: `src/routes/index.ts` mounts: health, clients, articles, invoices, exports, dashboard
- `pnpm --filter @workspace/api-server run dev`

### `artifacts/facturation` (`@workspace/facturation`)

React + Vite billing frontend.

- Pages: Dashboard, Clients, ClientDetail, Articles, Invoices, InvoiceForm, InvoiceDetail, InvoicePrint
- Key deps: @tanstack/react-query, wouter, react-hook-form, recharts, lucide-react, date-fns
- `pnpm --filter @workspace/facturation run dev`

### `lib/db` (`@workspace/db`)

Database layer using Drizzle ORM with PostgreSQL.

- `src/schema/clients.ts` — clients table
- `src/schema/articles.ts` — articles table
- `src/schema/invoices.ts` — invoices + invoice_lines tables
- Run migrations: `pnpm --filter @workspace/db run push`

### `lib/api-spec` (`@workspace/api-spec`)

OpenAPI 3.1 spec (`openapi.yaml`) and Orval config.
Run codegen: `pnpm --filter @workspace/api-spec run codegen`
