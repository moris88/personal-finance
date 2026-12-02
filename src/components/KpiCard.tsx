interface Props {
  titolo: string;
  valore: string;
  dettaglio?: string;
  tono?: 'neutro' | 'positivo' | 'negativo';
}

const COLORI = {
  neutro: 'text-slate-900 dark:text-slate-100',
  positivo: 'text-emerald-700 dark:text-emerald-400',
  negativo: 'text-rose-700 dark:text-rose-400',
};

export function KpiCard({ titolo, valore, dettaglio, tono = 'neutro' }: Props) {
  return (
    <div className="card">
      <p className="text-sm text-slate-500 dark:text-slate-400">{titolo}</p>
      <p className={`mt-1 text-2xl font-semibold tabular-nums ${COLORI[tono]}`}>{valore}</p>
      {dettaglio && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{dettaglio}</p>}
    </div>
  );
}
