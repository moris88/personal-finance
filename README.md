# Personale Finance

Applicazione desktop (Electron) per la gestione delle finanze personali, con interfaccia in italiano.

**Stack:** React · TypeScript · Tailwind CSS 4 · Electron · Vite · Vitest · Biome · pnpm

## Avvio rapido

```bash
pnpm install          # installa dipendenze (scarica anche il binario di Electron)
pnpm dev              # Vite + Electron in sviluppo (hot reload)
pnpm test             # test Vitest
pnpm lint             # Biome (lint + formattazione)
pnpm start            # build di produzione e avvio dell'app
pnpm dist             # installer (electron-builder) nella cartella release/
```

Richiede Node.js 20+ e pnpm (`corepack enable` oppure `npm i -g pnpm`).

## Dati

Tutti i dati (entrate, spese, regole ricorrenti, categorie, preferenze) stanno in **un solo file JSON**
(`personale-finance.json`). Di default in `Documenti/Personale Finance/`; da **Impostazioni** si può
scegliere un'altra cartella, aprire la cartella, esportare un backup o importare un JSON.
Il percorso scelto è ricordato in `userData/config.json`.

- Scrittura atomica (file temporaneo + `fsync` + rename) e copia `.bak` della versione precedente valida.
- Validazione dello schema (zod) a ogni lettura/scrittura.
- File corrotto → rinominato in `.corrotto-<data>` e ripristino dal `.bak`, altrimenti archivio vuoto.

## Risparmi

Portafogli di risparmio illimitati: ognuno ha un **saldo iniziale**, un **budget/obiettivo** facoltativo con scadenza
(barra di avanzamento, importo mancante e versamento mensile consigliato) e uno storico di versamenti e prelievi.
I prelievi non possono superare il saldo. I portafogli sono separati dal bilancio entrate/spese della dashboard.

## Ricorrenze

Una transazione ricorrente è salvata **una sola volta** come regola (`ricorrenza: { frequenza, dataFine?, eccezioni? }`).
Le occorrenze del periodo vengono calcolate al volo (`src/domain/recurrence.ts`), quindi il salvataggio non
può generare duplicati. Il giorno 31 cade sull'ultimo giorno dei mesi più corti; il 29/02 annuale diventa 28/02
negli anni non bisestili. Una singola occorrenza si può saltare senza toccare le altre.

## Struttura

```
electron/        main (finestra, IPC, dialoghi), preload (contextBridge), storage su file (+ test)
src/domain/      tipi, schema zod, date, ricorrenze, statistiche, formattazione, operazioni (+ test)
src/shared/      contratto IPC condiviso tra main, preload e renderer
src/state/       contesto dell'archivio (salvataggio automatico) e tema
src/components/  Modale, KPI, filtro periodo, grafici, form transazione
src/pages/       Dashboard, Entrate/Spese, Categorie, Impostazioni
tests/           test di integrazione (dati -> disco -> statistiche)
scripts/         build di main/preload con esbuild
```

## Sicurezza Electron

`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, preload che espone solo `window.api`,
verifica del mittente IPC, navigazione e nuove finestre bloccate, Content-Security-Policy nella build di produzione.
