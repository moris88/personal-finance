import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { Archivio } from '@/domain/types';
import { ottieniApi } from '@/lib/api';
import type { ApiPersonaleFinance } from '@/shared/ipc';

interface ContestoArchivio {
  archivio: Archivio;
  percorso: string;
  /** Versione dell'app. */
  versioneApp: string;
  api: ApiPersonaleFinance;
  /** Avviso del caricamento (es. file ripristinato da backup). */
  avviso?: string;
  chiudiAvviso: () => void;
  /** Errore dell'ultimo salvataggio su disco, se presente. */
  erroreSalvataggio?: string;
  /** Applica una trasformazione pura all'archivio e la salva automaticamente. */
  aggiorna: (trasformazione: (corrente: Archivio) => Archivio) => void;
  /** Sostituisce l'intero archivio (cambio cartella, importazione). */
  sostituisci: (archivio: Archivio, percorso: string) => void;
}

const Contesto = createContext<ContestoArchivio | null>(null);

export function useArchivio(): ContestoArchivio {
  const valore = useContext(Contesto);
  if (!valore) throw new Error('useArchivio deve essere usato dentro ArchivioProvider');
  return valore;
}

const RITARDO_SALVATAGGIO_MS = 150;

export function ArchivioProvider({ children }: { children: ReactNode }) {
  const api = useMemo(() => ottieniApi(), []);
  const [archivio, setArchivio] = useState<Archivio | null>(null);
  const [percorso, setPercorso] = useState('');
  const [versioneApp, setVersioneApp] = useState('');
  const [avviso, setAvviso] = useState<string | undefined>();
  const [erroreCaricamento, setErroreCaricamento] = useState<string | undefined>();
  const [erroreSalvataggio, setErroreSalvataggio] = useState<string | undefined>();
  const riferimento = useRef<Archivio | null>(null);
  const daSalvare = useRef(false);

  useEffect(() => {
    let attivo = true;
    api
      .carica()
      .then((info) => {
        if (!attivo) return;
        riferimento.current = info.archivio;
        setArchivio(info.archivio);
        setPercorso(info.percorso);
        setVersioneApp(info.versioneApp);
        setAvviso(info.avviso);
      })
      .catch((e: unknown) => {
        if (attivo) setErroreCaricamento(e instanceof Error ? e.message : String(e));
      });
    return () => {
      attivo = false;
    };
  }, [api]);

  // Salvataggio automatico con piccolo debounce.
  useEffect(() => {
    if (!archivio || !daSalvare.current) return;
    const timer = setTimeout(() => {
      daSalvare.current = false;
      api
        .salva(archivio)
        .then((esito) => setErroreSalvataggio(esito.ok ? undefined : esito.errore))
        .catch((e: unknown) => setErroreSalvataggio(e instanceof Error ? e.message : String(e)));
    }, RITARDO_SALVATAGGIO_MS);
    return () => clearTimeout(timer);
  }, [archivio, api]);

  const aggiorna = useCallback((trasformazione: (corrente: Archivio) => Archivio) => {
    const corrente = riferimento.current;
    if (!corrente) return;
    const nuovo = trasformazione(corrente); // può lanciare: l'errore risale al chiamante
    riferimento.current = nuovo;
    daSalvare.current = true;
    setArchivio(nuovo);
  }, []);

  const sostituisci = useCallback((nuovo: Archivio, nuovoPercorso: string) => {
    riferimento.current = nuovo;
    daSalvare.current = false; // già scritto su disco dal processo main
    setArchivio(nuovo);
    setPercorso(nuovoPercorso);
    setErroreSalvataggio(undefined);
  }, []);

  if (erroreCaricamento) {
    return (
      <div className="m-8 max-w-xl rounded-xl border border-rose-300 bg-rose-50 p-6 text-rose-900 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-100">
        <h1 className="mb-2 text-lg font-semibold">Impossibile caricare i dati</h1>
        <p className="text-sm">{erroreCaricamento}</p>
      </div>
    );
  }
  if (!archivio) {
    return <div className="p-8 text-sm text-slate-500">Caricamento in corso…</div>;
  }

  return (
    <Contesto.Provider
      value={{
        archivio,
        percorso,
        versioneApp,
        api,
        avviso,
        chiudiAvviso: () => setAvviso(undefined),
        erroreSalvataggio,
        aggiorna,
        sostituisci,
      }}
    >
      {children}
    </Contesto.Provider>
  );
}
