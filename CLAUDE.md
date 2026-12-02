# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

"Personale Finance": Electron desktop app (React 19 + TypeScript + Tailwind 4 + Vite) for personal finances. UI, comments and most domain identifiers are in **Italian** (`archivio`, `transazione`, `portafoglio`, `ricorrenza`…) — follow that existing naming convention in domain code.

## Commands (pnpm, Node >= 20)

```bash
pnpm dev               # Vite (5173) + Electron with hot reload
pnpm build             # tsc --noEmit + vite build + esbuild of main/preload (scripts/build-electron.mjs)
pnpm start             # production build + launch
pnpm dist              # installer via electron-builder -> release/
pnpm test              # vitest run (node env)
pnpm vitest run src/domain/recurrence.test.ts   # single file
pnpm vitest run -t "nome del test"              # single test by name
pnpm typecheck         # tsc --noEmit
pnpm lint / lint:fix   # Biome check (lint + format + organize imports)
```

Biome rules worth knowing: `useImportType`, `noNonNullAssertion`, unused imports/variables are errors. Single quotes, 100 cols. Path alias `@` → `src/`.

## Architecture

Three layers, with the whole dataset being **one JSON document** (`Archivio`):

- **`src/domain/`** — pure, framework-free logic, fully unit-tested. `types.ts` + `schema.ts` (zod) define `Archivio`; `archivio.ts` serializes/deserializes with validation; `operazioni.ts` / `portafogli.ts` are pure `Archivio -> Archivio` transformations; `stats.ts` computes dashboard figures; `recurrence.ts` expands recurring rules.
- **`electron/`** — `main.ts` (window, IPC handlers, dialogs, security hardening), `preload.ts` (exposes only `window.api` via contextBridge), `storage.ts` (file I/O: atomic write tmp+fsync+rename, `.bak` copy, corrupted file renamed to `.corrotto-<data>` with restore from `.bak`). Custom data folder path persisted in `userData/config.json`. Built to `dist-electron/*.cjs` with esbuild, not Vite.
- **Renderer (`src/`)** — `src/shared/ipc.ts` is the single IPC contract (`CANALI` channel names + `ApiPersonaleFinance` interface) shared by main, preload and renderer; change all three together. `src/lib/api.ts` returns `window.api` or a **localStorage fallback** so the UI runs in a plain browser without Electron. `src/state/ArchivioContext.tsx` holds the in-memory archive; mutations go through `aggiorna(fn)` with a pure transformation, which triggers a debounced auto-save (150 ms). Pages in `src/pages/`, shared UI in `src/components/` (no external UI libraries; charts use recharts).

### Key domain rules

- **Recurring transactions are stored once as a rule** (`ricorrenza: { frequenza, dataFine?, eccezioni? }`); occurrences are computed on the fly per period — never materialize them. Day 31 clamps to month end; Feb 29 yearly → Feb 28 in non-leap years. Skipping a single occurrence = adding to `eccezioni`.
- **Savings wallets (`portafogli`)** are separate from the income/expense balance: initial balance, optional goal with deadline, history of deposits/withdrawals; withdrawals cannot exceed the balance.
- Every read/write validates the schema with zod — when adding fields, update `types.ts`, `schema.ts` and keep old files loadable.

### Electron security (keep intact)

`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, IPC sender verification, navigation/new windows blocked, CSP in production build.

## Tests

Vitest in `node` environment: `src/**/*.test.ts`, `electron/**/*.test.ts`, `tests/**/*.test.ts` (integration: data → disk → stats). Coverage targets `src/domain/**` and `electron/storage.ts`. No React component tests.
