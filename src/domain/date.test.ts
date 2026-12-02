import { describe, expect, it } from 'vitest';
import {
  aggiungiGiorni,
  aggiungiMesi,
  differenzaGiorni,
  elencaMesi,
  fineMese,
  formatDataIT,
  isDataISOValida,
  nomeMese,
  oggiISO,
} from './date';

describe('date', () => {
  it('valida le date ISO', () => {
    expect(isDataISOValida('2024-02-29')).toBe(true);
    expect(isDataISOValida('2025-02-29')).toBe(false);
    expect(isDataISOValida('2025-13-01')).toBe(false);
    expect(isDataISOValida('01/02/2025')).toBe(false);
  });

  it('aggiunge giorni attraversando mesi e anni', () => {
    expect(aggiungiGiorni('2025-12-30', 3)).toBe('2026-01-02');
    expect(aggiungiGiorni('2026-03-01', -1)).toBe('2026-02-28');
    expect(differenzaGiorni('2026-03-01', '2026-02-01')).toBe(28);
  });

  it('aggiunge mesi riducendo il giorno se necessario ma senza "scivolare"', () => {
    expect(aggiungiMesi('2026-01-31', 1)).toBe('2026-02-28');
    expect(aggiungiMesi('2028-01-31', 1)).toBe('2028-02-29');
    expect(aggiungiMesi('2026-01-31', 2)).toBe('2026-03-31');
    expect(aggiungiMesi('2026-11-15', 3)).toBe('2027-02-15');
    expect(aggiungiMesi('2026-03-15', -4)).toBe('2025-11-15');
  });

  it('elenca i mesi e formatta in italiano', () => {
    expect(elencaMesi('2025-11-10', '2026-02-01')).toEqual([
      '2025-11',
      '2025-12',
      '2026-01',
      '2026-02',
    ]);
    expect(fineMese('2026-02-10')).toBe('2026-02-28');
    expect(formatDataIT('2026-03-05')).toBe('05/03/2026');
    expect(nomeMese('2026-03')).toBe('marzo 2026');
    expect(nomeMese('2026-03', 'breve')).toBe('mar 26');
    expect(oggiISO(new Date(2026, 11, 2))).toBe('2026-12-02');
  });
});
