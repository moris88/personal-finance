import { useState } from 'react';
import { impostaPreferenze } from '@/domain/operazioni';
import { Categorie } from '@/pages/Categorie';
import { Dashboard } from '@/pages/Dashboard';
import { Impostazioni } from '@/pages/Impostazioni';
import { Risparmi } from '@/pages/Risparmi';
import { Transazioni } from '@/pages/Transazioni';
import { ArchivioProvider, useArchivio } from '@/state/ArchivioContext';
import { TemaContext, useApplicaTema } from '@/state/useTema';

type Vista = 'dashboard' | 'entrate' | 'spese' | 'risparmi' | 'categorie' | 'impostazioni';

const VOCI: { id: Vista; etichetta: string }[] = [
  { id: 'dashboard', etichetta: 'Dashboard' },
  { id: 'entrate', etichetta: 'Entrate' },
  { id: 'spese', etichetta: 'Spese' },
  { id: 'risparmi', etichetta: 'Risparmi' },
  { id: 'categorie', etichetta: 'Categorie' },
  { id: 'impostazioni', etichetta: 'Impostazioni' },
];

function Guscio() {
  const { archivio, aggiorna, avviso, chiudiAvviso, erroreSalvataggio } = useArchivio();
  const temaEffettivo = useApplicaTema(archivio.preferenze.tema);
  const [vista, setVista] = useState<Vista>('dashboard');

  const alternaTema = () =>
    aggiorna((a) => impostaPreferenze(a, { tema: temaEffettivo === 'scuro' ? 'chiaro' : 'scuro' }));

  return (
    <TemaContext.Provider value={temaEffettivo}>
      <div className="flex h-screen">
        <nav
          aria-label="Navigazione principale"
          className="flex w-56 shrink-0 flex-col border-r border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
        >
          <h1 className="mb-6 text-lg font-bold text-sky-700 dark:text-sky-400">
            Personale Finance
          </h1>
          <ul className="space-y-1">
            {VOCI.map((v) => (
              <li key={v.id}>
                <button
                  type="button"
                  aria-current={vista === v.id ? 'page' : undefined}
                  onClick={() => setVista(v.id)}
                  className={`w-full rounded-lg px-3 py-2 text-left text-sm font-medium transition ${
                    vista === v.id
                      ? 'bg-sky-600 text-white'
                      : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  {v.etichetta}
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={alternaTema}
            className="btn btn-secondario mt-auto"
            aria-label={`Passa al tema ${temaEffettivo === 'scuro' ? 'chiaro' : 'scuro'}`}
          >
            {temaEffettivo === 'scuro' ? '☀ Tema chiaro' : '☾ Tema scuro'}
          </button>
        </nav>

        <main className="flex-1 overflow-y-auto p-6">
          {avviso && (
            <div
              role="status"
              className="mb-4 flex items-start justify-between gap-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100"
            >
              <span>{avviso}</span>
              <button
                type="button"
                className="btn btn-secondario !px-2 !py-1"
                onClick={chiudiAvviso}
              >
                Chiudi
              </button>
            </div>
          )}
          {erroreSalvataggio && (
            <div
              role="alert"
              className="mb-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950 dark:text-rose-200"
            >
              Salvataggio non riuscito: {erroreSalvataggio}. Le modifiche restano in memoria finché
              l’app è aperta: controlla i permessi della cartella nelle Impostazioni.
            </div>
          )}
          {vista === 'dashboard' && <Dashboard />}
          {vista === 'entrate' && <Transazioni tipo="entrata" />}
          {vista === 'spese' && <Transazioni tipo="spesa" />}
          {vista === 'risparmi' && <Risparmi />}
          {vista === 'categorie' && <Categorie />}
          {vista === 'impostazioni' && <Impostazioni />}
        </main>
      </div>
    </TemaContext.Provider>
  );
}

export default function App() {
  return (
    <ArchivioProvider>
      <Guscio />
    </ArchivioProvider>
  );
}
