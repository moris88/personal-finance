import { useId } from 'react';
import type { PresetPeriodo } from '@/domain/types';

export const ETICHETTE_PRESET: Record<PresetPeriodo, string> = {
  'mese-corrente': 'Mese corrente',
  'ultimi-3-mesi': 'Ultimi 3 mesi',
  'ultimi-6-mesi': 'Ultimi 6 mesi',
  'ultimi-12-mesi': 'Ultimi 12 mesi',
  'anno-corrente': 'Anno corrente',
  personalizzato: 'Intervallo personalizzato',
};

interface Props {
  preset: PresetPeriodo;
  onPreset: (preset: PresetPeriodo) => void;
  da: string;
  a: string;
  onDa: (valore: string) => void;
  onA: (valore: string) => void;
}

export function FiltroPeriodo({ preset, onPreset, da, a, onDa, onA }: Props) {
  const id = useId();
  return (
    <div className="flex flex-wrap items-end gap-3">
      <div>
        <label htmlFor={`${id}-preset`} className="etichetta">
          Periodo
        </label>
        <select
          id={`${id}-preset`}
          className="campo"
          value={preset}
          onChange={(e) => onPreset(e.target.value as PresetPeriodo)}
        >
          {(Object.keys(ETICHETTE_PRESET) as PresetPeriodo[]).map((p) => (
            <option key={p} value={p}>
              {ETICHETTE_PRESET[p]}
            </option>
          ))}
        </select>
      </div>
      {preset === 'personalizzato' && (
        <>
          <div>
            <label htmlFor={`${id}-da`} className="etichetta">
              Dal
            </label>
            <input
              id={`${id}-da`}
              type="date"
              className="campo"
              value={da}
              onChange={(e) => e.target.value && onDa(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor={`${id}-a`} className="etichetta">
              Al
            </label>
            <input
              id={`${id}-a`}
              type="date"
              className="campo"
              value={a}
              onChange={(e) => e.target.value && onA(e.target.value)}
            />
          </div>
        </>
      )}
    </div>
  );
}
