import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { COLORE_CATEGORIA_SCONOSCIUTA } from '@/domain/categorie';
import { nomeMese } from '@/domain/date';
import { formatPercentuale, formatValuta } from '@/domain/format';
import type { PuntoMensile, VoceCategoria } from '@/domain/stats';
import type { Categoria, Valuta } from '@/domain/types';
import { type TemaEffettivo, useTemaEffettivo } from '@/state/useTema';

const PALETTE = {
  chiaro: {
    testo: '#334155',
    griglia: '#e2e8f0',
    sfondo: '#ffffff',
    bordo: '#cbd5e1',
    entrate: '#0284c7',
    spese: '#ea580c',
    saldo: '#7c3aed',
  },
  scuro: {
    testo: '#cbd5e1',
    griglia: '#334155',
    sfondo: '#1e293b',
    bordo: '#475569',
    entrate: '#38bdf8',
    spese: '#fb923c',
    saldo: '#a78bfa',
  },
} satisfies Record<TemaEffettivo, Record<string, string>>;

function usePalette() {
  return PALETTE[useTemaEffettivo()];
}

const compatto = (n: number) =>
  new Intl.NumberFormat('it-IT', { notation: 'compact', maximumFractionDigits: 1 }).format(n);

interface PropsSerie {
  dati: PuntoMensile[];
  valuta: Valuta;
}

export function GraficoEntrateSpese({ dati, valuta }: PropsSerie) {
  const p = usePalette();
  const punti = dati.map((d) => ({ ...d, etichetta: nomeMese(d.mese, 'breve') }));
  return (
    <div role="img" aria-label="Grafico mensile di entrate, spese e saldo">
      <ResponsiveContainer width="100%" height={300}>
        <ComposedChart data={punti} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke={p.griglia} strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="etichetta" stroke={p.testo} tick={{ fill: p.testo, fontSize: 12 }} />
          <YAxis
            stroke={p.testo}
            tick={{ fill: p.testo, fontSize: 12 }}
            tickFormatter={compatto}
            width={48}
          />
          <Tooltip
            formatter={(valore) => formatValuta(Number(valore), valuta)}
            contentStyle={{ background: p.sfondo, border: `1px solid ${p.bordo}`, borderRadius: 8 }}
            labelStyle={{ color: p.testo }}
            itemStyle={{ color: p.testo }}
            cursor={{ fill: p.griglia, opacity: 0.4 }}
          />
          <Legend wrapperStyle={{ color: p.testo }} />
          <Bar dataKey="entrate" name="Entrate" fill={p.entrate} radius={[4, 4, 0, 0]} />
          <Bar dataKey="spese" name="Spese" fill={p.spese} radius={[4, 4, 0, 0]} />
          <Line dataKey="saldo" name="Saldo" stroke={p.saldo} strokeWidth={2} dot={{ r: 3 }} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

interface PropsCategorie {
  voci: VoceCategoria[];
  categorie: Categoria[];
  valuta: Valuta;
}

function infoCategoria(categorie: Categoria[], id: string) {
  const c = categorie.find((x) => x.id === id);
  return {
    nome: c?.nome ?? 'Categoria eliminata',
    colore: c?.colore ?? COLORE_CATEGORIA_SCONOSCIUTA,
  };
}

/** Donut con legenda testuale (accessibile anche senza distinguere i colori). */
export function GraficoCategorie({ voci, categorie, valuta }: PropsCategorie) {
  const p = usePalette();
  const dati = voci.map((v) => ({ ...v, ...infoCategoria(categorie, v.categoriaId) }));
  return (
    <div className="grid items-center gap-4 sm:grid-cols-2">
      <div role="img" aria-label="Grafico a ciambella della ripartizione per categoria">
        <ResponsiveContainer width="100%" height={240}>
          <PieChart>
            <Pie
              data={dati}
              dataKey="totale"
              nameKey="nome"
              innerRadius={55}
              outerRadius={95}
              paddingAngle={2}
              stroke={p.sfondo}
            >
              {dati.map((d) => (
                <Cell key={d.categoriaId} fill={d.colore} />
              ))}
            </Pie>
            <Tooltip
              formatter={(valore) => formatValuta(Number(valore), valuta)}
              contentStyle={{
                background: p.sfondo,
                border: `1px solid ${p.bordo}`,
                borderRadius: 8,
              }}
              labelStyle={{ color: p.testo }}
              itemStyle={{ color: p.testo }}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="space-y-1 text-sm">
        {dati.map((d) => (
          <li key={d.categoriaId} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2">
              <span className="inline-block h-3 w-3 rounded-sm" style={{ background: d.colore }} />
              {d.nome}
            </span>
            <span className="tabular-nums text-slate-600 dark:text-slate-300">
              {formatValuta(d.totale, valuta)} · {formatPercentuale(d.percentuale)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function GraficoEntratePerTipologia({ voci, categorie, valuta }: PropsCategorie) {
  const p = usePalette();
  const dati = voci.map((v) => ({ ...v, ...infoCategoria(categorie, v.categoriaId) }));
  return (
    <div role="img" aria-label="Grafico a barre delle entrate per tipologia">
      <ResponsiveContainer width="100%" height={Math.max(160, dati.length * 44 + 40)}>
        <BarChart data={dati} layout="vertical" margin={{ top: 4, right: 16, bottom: 0, left: 8 }}>
          <CartesianGrid stroke={p.griglia} strokeDasharray="3 3" horizontal={false} />
          <XAxis
            type="number"
            stroke={p.testo}
            tick={{ fill: p.testo, fontSize: 12 }}
            tickFormatter={compatto}
          />
          <YAxis
            type="category"
            dataKey="nome"
            width={140}
            stroke={p.testo}
            tick={{ fill: p.testo, fontSize: 12 }}
          />
          <Tooltip
            formatter={(valore) => formatValuta(Number(valore), valuta)}
            contentStyle={{ background: p.sfondo, border: `1px solid ${p.bordo}`, borderRadius: 8 }}
            labelStyle={{ color: p.testo }}
            itemStyle={{ color: p.testo }}
            cursor={{ fill: p.griglia, opacity: 0.4 }}
          />
          <Bar dataKey="totale" name="Totale" radius={[0, 4, 4, 0]}>
            {dati.map((d) => (
              <Cell key={d.categoriaId} fill={d.colore} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
