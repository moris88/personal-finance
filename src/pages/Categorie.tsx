import { type FormEvent, useId, useState } from 'react';
import { Modale } from '@/components/Modale';
import {
  aggiungiCategoria,
  eliminaCategoria,
  modificaCategoria,
  usiCategoria,
} from '@/domain/operazioni';
import type { Categoria, TipoTransazione } from '@/domain/types';
import { useArchivio } from '@/state/ArchivioContext';

type Stato =
  | { tipo: 'nuova'; tipoCategoria: TipoTransazione }
  | { tipo: 'modifica'; categoria: Categoria };

function FormCategoria({
  stato,
  onSalva,
  onAnnulla,
  errore,
}: {
  stato: Stato;
  onSalva: (nome: string, colore: string) => void;
  onAnnulla: () => void;
  errore: string | null;
}) {
  const id = useId();
  const [nome, setNome] = useState(stato.tipo === 'modifica' ? stato.categoria.nome : '');
  const [colore, setColore] = useState(
    stato.tipo === 'modifica' ? stato.categoria.colore : '#0ea5e9',
  );
  const invia = (e: FormEvent) => {
    e.preventDefault();
    onSalva(nome, colore);
  };
  return (
    <form onSubmit={invia} className="space-y-4">
      <div>
        <label htmlFor={`${id}-nome`} className="etichetta">
          Nome
        </label>
        <input
          id={`${id}-nome`}
          className="campo"
          value={nome}
          maxLength={60}
          onChange={(e) => setNome(e.target.value)}
        />
      </div>
      <div>
        <label htmlFor={`${id}-colore`} className="etichetta">
          Colore
        </label>
        <input
          id={`${id}-colore`}
          type="color"
          className="h-10 w-20 cursor-pointer rounded border border-slate-300 bg-transparent dark:border-slate-700"
          value={colore}
          onChange={(e) => setColore(e.target.value)}
        />
      </div>
      {errore && (
        <p role="alert" className="errore-campo">
          {errore}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-secondario" onClick={onAnnulla}>
          Annulla
        </button>
        <button type="submit" className="btn btn-primario">
          Salva
        </button>
      </div>
    </form>
  );
}

export function Categorie() {
  const { archivio, aggiorna } = useArchivio();
  const [stato, setStato] = useState<Stato | null>(null);
  const [errore, setErrore] = useState<string | null>(null);

  function salva(nome: string, colore: string) {
    if (!stato) return;
    try {
      if (stato.tipo === 'nuova') {
        aggiorna((a) => aggiungiCategoria(a, { nome, tipo: stato.tipoCategoria, colore }));
      } else {
        aggiorna((a) => modificaCategoria(a, stato.categoria.id, { nome, colore }));
      }
      setStato(null);
      setErrore(null);
    } catch (e) {
      setErrore(e instanceof Error ? e.message : String(e));
    }
  }

  function elimina(c: Categoria) {
    try {
      aggiorna((a) => eliminaCategoria(a, c.id));
      setErrore(null);
    } catch (e) {
      setErrore(e instanceof Error ? e.message : String(e));
    }
  }

  const colonna = (tipo: TipoTransazione, titolo: string) => (
    <section className="card">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="font-medium">{titolo}</h3>
        <button
          type="button"
          className="btn btn-secondario !px-2 !py-1"
          onClick={() => {
            setErrore(null);
            setStato({ tipo: 'nuova', tipoCategoria: tipo });
          }}
        >
          + Aggiungi
        </button>
      </div>
      <ul className="divide-y divide-slate-200 dark:divide-slate-800">
        {archivio.categorie
          .filter((c) => c.tipo === tipo)
          .map((c) => {
            const usi = usiCategoria(archivio, c.id);
            return (
              <li key={c.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="flex items-center gap-2">
                  <span
                    className="inline-block h-3 w-3 rounded-sm"
                    style={{ background: c.colore }}
                  />
                  {c.nome}
                  <span className="text-xs text-slate-500">
                    ({usi} {usi === 1 ? 'voce' : 'voci'})
                  </span>
                </span>
                <span className="flex gap-1">
                  <button
                    type="button"
                    className="btn btn-secondario !px-2 !py-1"
                    onClick={() => {
                      setErrore(null);
                      setStato({ tipo: 'modifica', categoria: c });
                    }}
                  >
                    Modifica
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondario !px-2 !py-1"
                    disabled={usi > 0}
                    title={usi > 0 ? 'Categoria in uso: non eliminabile' : 'Elimina categoria'}
                    onClick={() => elimina(c)}
                  >
                    Elimina
                  </button>
                </span>
              </li>
            );
          })}
      </ul>
    </section>
  );

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">Categorie</h2>
      <p className="text-sm text-slate-500 dark:text-slate-400">
        Personalizza le categorie di entrate e spese. Le categorie usate da almeno una voce non
        possono essere eliminate.
      </p>
      {errore && !stato && (
        <p
          role="alert"
          className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950 dark:text-rose-200"
        >
          {errore}
        </p>
      )}
      <div className="grid gap-6 lg:grid-cols-2">
        {colonna('entrata', 'Entrate')}
        {colonna('spesa', 'Spese')}
      </div>
      {stato && (
        <Modale
          titolo={stato.tipo === 'nuova' ? 'Nuova categoria' : 'Modifica categoria'}
          onChiudi={() => setStato(null)}
        >
          <FormCategoria
            stato={stato}
            onSalva={salva}
            onAnnulla={() => setStato(null)}
            errore={errore}
          />
        </Modale>
      )}
    </div>
  );
}
