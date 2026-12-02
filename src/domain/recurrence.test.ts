import { describe, expect, it } from 'vitest';
import { creaArchivioVuoto, deserializzaArchivio, serializzaArchivio } from './archivio';
import { espandiOccorrenze } from './recurrence';
import type { Transazione } from './types';

const base: Omit<Transazione, 'id' | 'data'> = {
  tipo: 'spesa',
  importo: 100,
  categoriaId: 'sp-affitto',
  descrizione: 'Affitto',
};

const date = (t: Transazione[], da: string, a: string) =>
  espandiOccorrenze(t, { da, a }).map((o) => o.data);

describe('espansione delle ricorrenze', () => {
  it('include le transazioni singole solo se nel periodo', () => {
    const t: Transazione = { ...base, id: 'a', data: '2026-03-10' };
    expect(date([t], '2026-03-01', '2026-03-31')).toEqual(['2026-03-10']);
    expect(date([t], '2026-04-01', '2026-04-30')).toEqual([]);
    expect(espandiOccorrenze([t], { da: '2026-03-31', a: '2026-03-01' })).toEqual([]);
  });

  it('mensile: una occorrenza per mese, estremi inclusi', () => {
    const t: Transazione = {
      ...base,
      id: 'a',
      data: '2026-01-05',
      ricorrenza: { frequenza: 'mensile' },
    };
    expect(date([t], '2026-01-01', '2026-04-30')).toEqual([
      '2026-01-05',
      '2026-02-05',
      '2026-03-05',
      '2026-04-05',
    ]);
    expect(date([t], '2026-03-05', '2026-03-05')).toEqual(['2026-03-05']);
    expect(date([t], '2026-02-06', '2026-03-31')).toEqual(['2026-03-05']);
    expect(date([t], '2025-01-01', '2025-12-31')).toEqual([]);
  });

  it("mensile: il giorno 31 cade sull'ultimo giorno dei mesi più corti", () => {
    const t: Transazione = {
      ...base,
      id: 'a',
      data: '2026-01-31',
      ricorrenza: { frequenza: 'mensile' },
    };
    expect(date([t], '2026-01-01', '2026-05-31')).toEqual([
      '2026-01-31',
      '2026-02-28',
      '2026-03-31',
      '2026-04-30',
      '2026-05-31',
    ]);
  });

  it('settimanale: ogni 7 giorni, anche con periodo che inizia dopo la partenza', () => {
    const t: Transazione = {
      ...base,
      id: 'a',
      data: '2026-01-01',
      ricorrenza: { frequenza: 'settimanale' },
    };
    expect(date([t], '2026-01-01', '2026-01-31')).toEqual([
      '2026-01-01',
      '2026-01-08',
      '2026-01-15',
      '2026-01-22',
      '2026-01-29',
    ]);
    expect(date([t], '2026-02-01', '2026-02-14')).toEqual(['2026-02-05', '2026-02-12']);
  });

  it('annuale: gestisce il 29 febbraio', () => {
    const t: Transazione = {
      ...base,
      id: 'a',
      data: '2024-02-29',
      ricorrenza: { frequenza: 'annuale' },
    };
    expect(date([t], '2024-01-01', '2028-12-31')).toEqual([
      '2024-02-29',
      '2025-02-28',
      '2026-02-28',
      '2027-02-28',
      '2028-02-29',
    ]);
  });

  it('rispetta la data di fine e le occorrenze saltate', () => {
    const t: Transazione = {
      ...base,
      id: 'a',
      data: '2026-01-10',
      ricorrenza: { frequenza: 'mensile', dataFine: '2026-04-10', eccezioni: ['2026-02-10'] },
    };
    expect(date([t], '2026-01-01', '2026-12-31')).toEqual([
      '2026-01-10',
      '2026-03-10',
      '2026-04-10',
    ]);
  });

  it('marca le occorrenze ricorrenti e le ordina per data', () => {
    const singola: Transazione = { ...base, id: 's', data: '2026-01-02', descrizione: 'Cena' };
    const ricorrente: Transazione = {
      ...base,
      id: 'r',
      data: '2026-01-01',
      ricorrenza: { frequenza: 'mensile' },
    };
    const occ = espandiOccorrenze([singola, ricorrente], { da: '2026-01-01', a: '2026-02-28' });
    expect(occ.map((o) => [o.data, o.ricorrente])).toEqual([
      ['2026-01-01', true],
      ['2026-01-02', false],
      ['2026-02-01', true],
    ]);
  });

  it('non genera duplicati dopo serializzazione e rilettura del JSON', () => {
    const archivio = creaArchivioVuoto();
    archivio.transazioni.push({
      ...base,
      id: 'r',
      data: '2026-01-05',
      ricorrenza: { frequenza: 'mensile' },
    });
    const periodo = { da: '2026-01-01', a: '2026-06-30' };
    const prima = espandiOccorrenze(archivio.transazioni, periodo);

    let corrente = archivio;
    for (let i = 0; i < 3; i++) {
      const esito = deserializzaArchivio(serializzaArchivio(corrente));
      if (!esito.ok) throw new Error('rilettura fallita');
      corrente = esito.archivio;
    }
    expect(corrente.transazioni).toHaveLength(1); // solo la regola, non le occorrenze
    expect(espandiOccorrenze(corrente.transazioni, periodo)).toEqual(prima);
    expect(prima).toHaveLength(6);
  });
});
