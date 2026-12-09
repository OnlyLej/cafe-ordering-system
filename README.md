# The Daily Grind Cafe

API-first cafe website and ordering starter built with Next.js App Router, TypeScript, Firebase Admin/Firestore, Tailwind CSS, and Vercel.

## Features
Data-driven menu, guest reservations, capacity transaction, staff order creation, cash totals, admin menu publishing, security rules, seed data, OpenAPI, and operational documentation.

## Architecture
```mermaid
flowchart LR
 Browser --> Next[Next.js Route Handlers /api/v1]
 Next --> Admin[Firebase Admin SDK]
 Admin --> Firestore[(Firestore)]
 Browser -. read-only realtime .-> Firestore
```

## Quick start
1. Install Node 20+, copy `.env.example` to `.env.local`, and fill Firebase values.
2. Run `npm install`, `npm run seed`, then `npm run dev`.
3. Open `/`, `/menu`, `/reserve`, `/pos`, `/admin/menu`, and `/docs`.
4. Run `npm run typecheck` and `npm run build`; connect the repository to Vercel.

## Scripts
`npm run dev`, `npm run build`, `npm run typecheck`, `npm run seed`.

## Structure
`app/` pages and API handlers; `lib/` Firebase/auth/rate-limit/types; `scripts/` seed; `docs/` guides; `firestore.rules`, `firestore.indexes.json`, and `openapi.json` are deployment artifacts.

## Documentation
See every file in `docs/`, especially `architecture.md`, `data-model.md`, `api.md`, `security.md`, the setup guides, user guides, `runbook.md`, `troubleshooting.md`, and `deployment-checklist.md`.
