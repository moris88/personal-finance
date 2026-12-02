import { describe, expect, it } from 'vitest';
import { formatNumero, formatPercentuale, formatValuta, parseImporto } from './format';

const norm = (s: string) => s.replace(/ /g, ' ');

describe('formattazione italiana', () => {
  it('formatta le valute con migliaia "." e decimali ","', () => {
    expect(norm(formatValuta(1234.5))).toBe('1.234,50 €');
    expect(norm(formatValuta(1234567.89))).toBe('1.234.567,89 €');
    expect(norm(formatValuta(-42))).toContain('42,00');
    expect(norm(formatValuta(10, 'USD'))).toMatch(/10,00 (US\$|USD)/);
  });

  it('formatta numeri e percentuali', () => {
    expect(formatNumero(1234.567)).toBe('1.234,57');
    expect(formatPercentuale(12.345)).toBe('12,3%');
  });
});

describe('parseImporto', () => {
  it('interpreta gli importi digitati in italiano', () => {
    expect(parseImporto('1.234,56')).toBe(1234.56);
    expect(parseImporto('12,5')).toBe(12.5);
    expect(parseImporto('€ 1.000')).toBe(1000);
    expect(parseImporto('12')).toBe(12);
    expect(parseImporto('12.5')).toBe(12.5);
    expect(parseImporto('1.234.567')).toBe(1234567);
  });

  it('rifiuta valori non numerici', () => {
    expect(parseImporto('')).toBeNull();
    expect(parseImporto('abc')).toBeNull();
    expect(parseImporto('12,3,4')).toBeNull();
    expect(parseImporto('-5')).toBeNull();
  });
});
