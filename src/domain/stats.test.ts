import { describe, expect, it } from 'vitest';
import { espandiOccorrenze } from './recurrence';
import {
  calcolaTotali,
  mediaMensile,
  numeroMesi,
  ripartizionePerCategoria,
  risolviPeriodo,
  serieMensile,
  topCategorieSpesa,
} from './stats';
import type { Occorrenza, Transazione } from './types';

const occ = (
  tipo: 'entrata' | 'spesa',
  importo: number,
  data: string,
  categoriaId: string,
  ricorrente = false,
): Occorrenza => ({
  transazioneId: `${tipo}-${data}-${categoriaId}`,
  tipo,
  importo,
  data,
  categoriaId,
  descrizione: '',
  ricorrente,
});

const dati: Occorrenza[] = [
  occ('entrata', 2000, '2026-01-27', 'ent-stipendio', true),
  occ('entrata', 150.5, '2026-01-15', 'ent-extra'),
  occ('spesa', 700, '2026-01-01', 'sp-affitto', true),
  occ('spesa', 200.25, '2026-01-10', 'sp-alimentari'),
  occ('spesa', 99.75, '2026-03-12', 'sp-alimentari'),
  occ('entrata', 2000, '2026-03-27', 'ent-stipendio', true),
];

describe('calcolaTotali', () => {
  it('calcola entrate, spese, saldo e tasso di risparmio', () => {
    const t = calcolaTotali(dati);
    expect(t.entrate).toBe(4150.5);
    expect(t.spese).toBe(1000);
    expect(t.saldo).toBe(3150.5);
    expect(t.tassoRisparmio).toBeCloseTo((3150.5 / 4150.5) * 100, 6);
    expect(t.speseRicorrenti).toBe(700);
    expect(t.incidenzaRicorrenti).toBeCloseTo(70, 6);
  });

  it('gestisce il caso senza movimenti', () => {
    expect(calcolaTotali([])).toEqual({
      entrate: 0,
      spese: 0,
      saldo: 0,
      tassoRisparmio: 0,
      speseRicorrenti: 0,
      incidenzaRicorrenti: 0,
    });
  });

  it('non accumula errori di virgola mobile', () => {
    const piccoli = [occ('spesa', 0.1, '2026-01-01', 'x'), occ('spesa', 0.2, '2026-01-02', 'x')];
    expect(calcolaTotali(piccoli).spese).toBe(0.3);
  });

  it('può avere saldo e tasso di risparmio negativi', () => {
    const t = calcolaTotali([
      occ('entrata', 100, '2026-01-01', 'a'),
      occ('spesa', 150, '2026-01-02', 'b'),
    ]);
    expect(t.saldo).toBe(-50);
    expect(t.tassoRisparmio).toBe(-50);
  });
});

describe('serieMensile', () => {
  it('include i mesi vuoti e calcola il saldo mensile', () => {
    const serie = serieMensile(dati, { da: '2026-01-01', a: '2026-03-31' });
    expect(serie.map((p) => p.mese)).toEqual(['2026-01', '2026-02', '2026-03']);
    expect(serie[0]).toEqual({ mese: '2026-01', entrate: 2150.5, spese: 900.25, saldo: 1250.25 });
    expect(serie[1]).toEqual({ mese: '2026-02', entrate: 0, spese: 0, saldo: 0 });
    expect(serie[2]?.saldo).toBe(1900.25);
  });

  it('ignora le occorrenze fuori dal periodo', () => {
    const serie = serieMensile(dati, { da: '2026-02-01', a: '2026-02-28' });
    expect(serie).toHaveLength(1);
    expect(serie[0]?.entrate).toBe(0);
  });
});

describe('ripartizione per categoria', () => {
  it('ordina per totale e le percentuali sommano a 100', () => {
    const r = ripartizionePerCategoria(dati, 'spesa');
    expect(r.map((v) => v.categoriaId)).toEqual(['sp-affitto', 'sp-alimentari']);
    expect(r[1]).toMatchObject({ totale: 300, conteggio: 2 });
    expect(r.reduce((s, v) => s + v.percentuale, 0)).toBeCloseTo(100, 6);
  });

  it('calcola le entrate per tipologia e le top categorie di spesa', () => {
    const r = ripartizionePerCategoria(dati, 'entrata');
    expect(r[0]).toMatchObject({ categoriaId: 'ent-stipendio', totale: 4000 });
    expect(topCategorieSpesa(dati, 1)).toHaveLength(1);
  });
});

describe('medie e periodi', () => {
  it('calcola le medie mensili sul numero di mesi del periodo', () => {
    const periodo = { da: '2026-01-01', a: '2026-03-31' };
    const m = mediaMensile(dati, periodo);
    expect(numeroMesi(periodo)).toBe(3);
    expect(m.mediaEntrate).toBe(1383.5);
    expect(m.mediaSpese).toBe(333.33);
    expect(m.mediaSaldo).toBe(1050.17);
  });

  it('risolve i preset di periodo', () => {
    const oggi = '2026-12-02';
    expect(risolviPeriodo('mese-corrente', oggi)).toEqual({ da: '2026-12-01', a: '2026-12-31' });
    expect(risolviPeriodo('ultimi-3-mesi', oggi)).toEqual({ da: '2026-10-01', a: '2026-12-31' });
    expect(risolviPeriodo('ultimi-6-mesi', oggi)).toEqual({ da: '2026-07-01', a: '2026-12-31' });
    expect(risolviPeriodo('ultimi-12-mesi', oggi)).toEqual({ da: '2026-01-01', a: '2026-12-31' });
    expect(risolviPeriodo('anno-corrente', '2026-05-10')).toEqual({
      da: '2026-01-01',
      a: '2026-12-31',
    });
    expect(risolviPeriodo('ultimi-3-mesi', '2026-02-10')).toEqual({
      da: '2025-12-01',
      a: '2026-02-28',
    });
    expect(risolviPeriodo('personalizzato', oggi, { da: '2026-05-10', a: '2026-02-01' })).toEqual({
      da: '2026-02-01',
      a: '2026-05-10',
    });
  });
});

describe('statistiche su transazioni ricorrenti espanse', () => {
  it('somma correttamente un affitto mensile su un anno', () => {
    const t: Transazione = {
      id: 'a',
      tipo: 'spesa',
      importo: 650.5,
      categoriaId: 'sp-affitto',
      data: '2026-01-01',
      descrizione: 'Affitto',
      ricorrenza: { frequenza: 'mensile' },
    };
    const periodo = risolviPeriodo('anno-corrente', '2026-06-01');
    const totali = calcolaTotali(espandiOccorrenze([t], periodo));
    expect(totali.spese).toBe(7806);
    expect(totali.incidenzaRicorrenti).toBe(100);
  });
});
