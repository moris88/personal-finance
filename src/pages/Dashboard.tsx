import { useMemo, useState } from 'react';
import { FiltroPeriodo } from '@/components/FiltroPeriodo';
import {
  GraficoCategorie,
  GraficoEntratePerTipologia,
  GraficoEntrateSpese,
} from '@/components/grafici';
import { KpiCard } from '@/components/KpiCard';
import { formatDataIT, oggiISO } from '@/domain/date';
import { formatPercentuale, formatValuta } from '@/domain/format';
import { espandiOccorrenze } from '@/domain/recurrence';
import {
  calcolaTotali,
  mediaMensile,
  ripartizionePerCategoria,
  risolviPeriodo,
  serieMensile,
  topCategorieSpesa,
} from '@/domain/stats';
import type { PresetPeriodo } from '@/domain/types';
import { useArchivio } from '@/state/ArchivioContext';

export function Dashboard() {
  const { archivio } = useArchivio();
  const { valuta } = archivio.preferenze;
  const oggi = oggiISO();
  const [preset, setPreset] = useState<PresetPeriodo>('ultimi-6-mesi');
  const [da, setDa] = useState(`${oggi.slice(0, 8)}01`);
  const [a, setA] = useState(oggi);

  const periodo = useMemo(() => risolviPeriodo(preset, oggi, { da, a }), [preset, oggi, da, a]);
  const occorrenze = useMemo(
    () => espandiOccorrenze(archivio.transazioni, periodo),
    [archivio.transazioni, periodo],
  );
  const totali = useMemo(() => calcolaTotali(occorrenze), [occorrenze]);
  const serie = useMemo(() => serieMensile(occorrenze, periodo), [occorrenze, periodo]);
  const spesePerCategoria = useMemo(
    () => ripartizionePerCategoria(occorrenze, 'spesa'),
    [occorrenze],
  );
  const entratePerTipologia = useMemo(
    () => ripartizionePerCategoria(occorrenze, 'entrata'),
    [occorrenze],
  );
  const medie = useMemo(() => mediaMensile(occorrenze, periodo), [occorrenze, periodo]);
  const top = useMemo(() => topCategorieSpesa(occorrenze, 3), [occorrenze]);

  const euro = (n: number) => formatValuta(n, valuta);
  const nomeCategoria = (id: string) =>
    archivio.categorie.find((c) => c.id === id)?.nome ?? 'Categoria eliminata';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold">Dashboard</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Dal {formatDataIT(periodo.da)} al {formatDataIT(periodo.a)} · include le occorrenze
            ricorrenti previste nel periodo
          </p>
        </div>
        <FiltroPeriodo preset={preset} onPreset={setPreset} da={da} a={a} onDa={setDa} onA={setA} />
      </div>

      <section
        aria-label="Indicatori principali"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5"
      >
        <KpiCard titolo="Entrate totali" valore={euro(totali.entrate)} />
        <KpiCard titolo="Spese totali" valore={euro(totali.spese)} />
        <KpiCard
          titolo="Saldo netto / Risparmio"
          valore={`${totali.saldo > 0 ? '+' : ''}${euro(totali.saldo)}`}
          tono={totali.saldo >= 0 ? 'positivo' : 'negativo'}
        />
        <KpiCard
          titolo="Tasso di risparmio"
          valore={formatPercentuale(totali.tassoRisparmio)}
          dettaglio="Saldo in rapporto alle entrate"
          tono={totali.tassoRisparmio >= 0 ? 'positivo' : 'negativo'}
        />
        <KpiCard
          titolo="Incidenza spese ricorrenti"
          valore={formatPercentuale(totali.incidenzaRicorrenti)}
          dettaglio={`${euro(totali.speseRicorrenti)} di spese fisse`}
        />
      </section>

      {occorrenze.length === 0 ? (
        <div className="card text-center text-sm text-slate-500 dark:text-slate-400">
          Nessun movimento nel periodo selezionato. Aggiungi entrate e spese dalle sezioni dedicate.
        </div>
      ) : (
        <>
          <section className="card">
            <h3 className="mb-3 font-medium">Entrate vs Spese nel tempo</h3>
            <GraficoEntrateSpese dati={serie} valuta={valuta} />
          </section>

          <div className="grid gap-6 xl:grid-cols-2">
            <section className="card">
              <h3 className="mb-3 font-medium">Spese per categoria</h3>
              {spesePerCategoria.length === 0 ? (
                <p className="text-sm text-slate-500">Nessuna spesa nel periodo.</p>
              ) : (
                <GraficoCategorie
                  voci={spesePerCategoria}
                  categorie={archivio.categorie}
                  valuta={valuta}
                />
              )}
            </section>
            <section className="card">
              <h3 className="mb-3 font-medium">Entrate per tipologia</h3>
              {entratePerTipologia.length === 0 ? (
                <p className="text-sm text-slate-500">Nessuna entrata nel periodo.</p>
              ) : (
                <GraficoEntratePerTipologia
                  voci={entratePerTipologia}
                  categorie={archivio.categorie}
                  valuta={valuta}
                />
              )}
            </section>
          </div>

          <section className="card">
            <h3 className="mb-3 font-medium">Statistiche</h3>
            <div className="grid gap-6 md:grid-cols-2">
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt>Media mensile entrate</dt>
                  <dd className="tabular-nums">{euro(medie.mediaEntrate)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt>Media mensile spese</dt>
                  <dd className="tabular-nums">{euro(medie.mediaSpese)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt>Media mensile saldo</dt>
                  <dd className="tabular-nums">{euro(medie.mediaSaldo)}</dd>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Calcolate su {medie.mesi} {medie.mesi === 1 ? 'mese' : 'mesi'}.
                </p>
              </dl>
              <div>
                <p className="mb-2 text-sm font-medium">Top categorie di spesa</p>
                {top.length === 0 ? (
                  <p className="text-sm text-slate-500">Nessuna spesa nel periodo.</p>
                ) : (
                  <ol className="space-y-1 text-sm">
                    {top.map((v, i) => (
                      <li key={v.categoriaId} className="flex justify-between gap-3">
                        <span>
                          {i + 1}. {nomeCategoria(v.categoriaId)}
                        </span>
                        <span className="tabular-nums">
                          {euro(v.totale)} · {formatPercentuale(v.percentuale)}
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
