import { createContext, useContext, useEffect, useState } from 'react';
import type { Tema } from '@/domain/types';

export type TemaEffettivo = 'chiaro' | 'scuro';

export const TemaContext = createContext<TemaEffettivo>('chiaro');
export const useTemaEffettivo = (): TemaEffettivo => useContext(TemaContext);

const QUERY = '(prefers-color-scheme: dark)';

/** Calcola il tema effettivo (chiaro/scuro), lo applica a <html> e lo ricorda per il prossimo avvio. */
export function useApplicaTema(preferenza: Tema): TemaEffettivo {
  const [sistemaScuro, setSistemaScuro] = useState(
    () => window.matchMedia?.(QUERY).matches ?? false,
  );

  useEffect(() => {
    const mq = window.matchMedia?.(QUERY);
    if (!mq) return;
    const gestore = (e: MediaQueryListEvent) => setSistemaScuro(e.matches);
    mq.addEventListener('change', gestore);
    return () => mq.removeEventListener('change', gestore);
  }, []);

  const effettivo: TemaEffettivo =
    preferenza === 'sistema' ? (sistemaScuro ? 'scuro' : 'chiaro') : preferenza;

  useEffect(() => {
    document.documentElement.classList.toggle('dark', effettivo === 'scuro');
    try {
      localStorage.setItem('personale-finance:tema', effettivo);
    } catch {
      // ignorato
    }
  }, [effettivo]);

  return effettivo;
}
