import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { caricaArchivio, salvaArchivio } from '../electron/storage';
import { aggiungiCategoria, aggiungiTransazione, saltaOccorrenza } from '../src/domain/operazioni';
import { espandiOccorrenze } from '../src/domain/recurrence';
import {
  calcolaTotali,
  ripartizionePerCategoria,
  risolviPeriodo,
  serieMensile,
} from '../src/domain/stats';

let cartella: string;

beforeEach(async () => {
  cartella = await mkdtemp(path.join(os.tmpdir(), 'pf-int-'));
});
afterEach(async () => {
  await rm(cartella, { recursive: true, force: true });
});

describe('flusso completo: dati -> disco -> statistiche', () => {
  it('mantiene totali e ricorrenze coerenti dopo salvataggi e riletture ripetuti', async () => {
    const file = path.join(cartella, 'personale-finance.json');
    let { archivio } = await caricaArchivio(file);

    archivio = aggiungiCategoria(archivio, {
      nome: 'Freelance',
      tipo: 'entrata',
      colore: '#0ea5e9',
    });
    const freelance = archivio.categorie.find((c) => c.nome === 'Freelance')?.id ?? '';

    archivio = aggiungiTransazione(archivio, {
      tipo: 'entrata',
      importo: 2100,
      categoriaId: 'ent-stipendio',
      data: '2026-01-27',
      descrizione: 'Stipendio',
      ricorrenza: { frequenza: 'mensile' },
    });
    archivio = aggiungiTransazione(archivio, {
      tipo: 'entrata',
      importo: 450.5,
      categoriaId: freelance,
      data: '2026-03-15',
      descrizione: 'Progetto sito',
    });
    archivio = aggiungiTransazione(archivio, {
      tipo: 'spesa',
      importo: 650,
      categoriaId: 'sp-affitto',
      data: '2026-01-31',
      descrizione: 'Affitto',
      ricorrenza: { frequenza: 'mensile' },
    });
    archivio = aggiungiTransazione(archivio, {
      tipo: 'spesa',
      importo: 9.99,
      categoriaId: 'sp-abbonamenti',
      data: '2026-01-05',
      descrizione: 'Streaming',
      ricorrenza: { frequenza: 'mensile', dataFine: '2026-04-05' },
    });
    const streaming = archivio.transazioni.find((t) => t.descrizione === 'Streaming');
    archivio = saltaOccorrenza(archivio, streaming?.id ?? '', '2026-02-05');

    for (let i = 0; i < 3; i++) {
      await salvaArchivio(file, archivio);
      archivio = (await caricaArchivio(file)).archivio;
    }
    expect(archivio.transazioni).toHaveLength(4);

    const periodo = risolviPeriodo('anno-corrente', '2026-06-15');
    const occ = espandiOccorrenze(archivio.transazioni, periodo);
    const totali = calcolaTotali(occ);

    // stipendio 12 x 2100 + 450,50; affitto 12 x 650; streaming: gen, mar, apr
    expect(totali.entrate).toBe(25650.5);
    expect(totali.spese).toBe(7829.97);
    expect(totali.saldo).toBe(17820.53);

    const serie = serieMensile(occ, periodo);
    expect(serie).toHaveLength(12);
    expect(serie[1]?.spese).toBe(650); // febbraio: streaming saltato, solo affitto
    expect(ripartizionePerCategoria(occ, 'entrata').map((v) => v.categoriaId)).toEqual([
      'ent-stipendio',
      freelance,
    ]);
  });
});
