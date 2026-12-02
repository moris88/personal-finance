import { access } from 'node:fs/promises';
import path from 'node:path';
import {
  app,
  BrowserWindow,
  dialog,
  type IpcMainInvokeEvent,
  ipcMain,
  Menu,
  shell,
} from 'electron';
import { serializzaArchivio, validaArchivio } from '../src/domain/archivio';
import { oggiISO } from '../src/domain/date';
import {
  CANALI,
  type EsitoCambio,
  type EsitoEsportazione,
  type EsitoSalvataggio,
  type InfoCaricamento,
} from '../src/shared/ipc';
import {
  caricaArchivio,
  ErroreValidazione,
  leggiArchivioDaFile,
  leggiConfig,
  NOME_FILE_DATI,
  salvaArchivio,
  scriviConfig,
  scriviFileAtomico,
} from './storage';

const URL_DEV = process.env.VITE_DEV_SERVER_URL;
let finestra: BrowserWindow | null = null;
let percorsoFile = '';

const cartellaConfig = () => app.getPath('userData');
const percorsoPredefinito = () =>
  path.join(app.getPath('documents'), 'Personale Finance', NOME_FILE_DATI);

const messaggioErrore = (e: unknown): string => {
  if (e instanceof ErroreValidazione) return e.message;
  return e instanceof Error ? e.message : String(e);
};

/** Accetta messaggi IPC solo dalla nostra pagina (file locale o dev server). */
function mittenteFidato(evento: IpcMainInvokeEvent): boolean {
  const url = evento.senderFrame?.url ?? '';
  return URL_DEV ? url.startsWith(URL_DEV) : url.startsWith('file://');
}

function gestisci<A extends unknown[], R>(
  canale: string,
  funzione: (...args: A) => Promise<R>,
): void {
  ipcMain.handle(canale, (evento, ...args) => {
    if (!mittenteFidato(evento)) throw new Error('Mittente IPC non autorizzato');
    return funzione(...(args as A));
  });
}

async function cartellaScrivibile(file: string): Promise<boolean> {
  try {
    await access(path.dirname(file));
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------- handlers

let caricamentoInCorso: Promise<InfoCaricamento> | null = null;

/** Chiamate ravvicinate (es. StrictMode in sviluppo) condividono lo stesso caricamento. */
function carica(): Promise<InfoCaricamento> {
  if (!caricamentoInCorso) {
    caricamentoInCorso = caricaDaDisco().finally(() => {
      caricamentoInCorso = null;
    });
  }
  return caricamentoInCorso;
}

async function caricaDaDisco(): Promise<InfoCaricamento> {
  const config = await leggiConfig(cartellaConfig());
  let avvisoPercorso: string | undefined;
  percorsoFile = config.percorsoFile ?? percorsoPredefinito();

  try {
    const esito = await caricaArchivio(percorsoFile);
    if (!config.percorsoFile) await scriviConfig(cartellaConfig(), { percorsoFile });
    return {
      archivio: esito.archivio,
      percorso: percorsoFile,
      avviso: esito.avviso,
      versioneApp: app.getVersion(),
    };
  } catch (errore) {
    // percorso non raggiungibile (unità scollegata, permessi...): si ripiega su userData
    if (config.percorsoFile && !(await cartellaScrivibile(config.percorsoFile))) {
      avvisoPercorso = `La cartella salvata (${path.dirname(config.percorsoFile)}) non è raggiungibile. Uso la cartella predefinita dell'app.`;
    } else {
      avvisoPercorso = `Impossibile leggere il file dati: ${messaggioErrore(errore)}. Uso la cartella predefinita dell'app.`;
    }
    percorsoFile = path.join(app.getPath('userData'), NOME_FILE_DATI);
    const esito = await caricaArchivio(percorsoFile);
    return {
      archivio: esito.archivio,
      percorso: percorsoFile,
      versioneApp: app.getVersion(),
      avviso: [avvisoPercorso, esito.avviso].filter(Boolean).join(' '),
    };
  }
}

async function salva(archivio: unknown): Promise<EsitoSalvataggio> {
  try {
    await salvaArchivio(percorsoFile, archivio as never);
    return { ok: true };
  } catch (errore) {
    return { ok: false, errore: messaggioErrore(errore) };
  }
}

async function scegliCartella(archivioCorrente: unknown): Promise<EsitoCambio> {
  if (!finestra) return { ok: false, errore: 'Finestra non disponibile' };
  const scelta = await dialog.showOpenDialog(finestra, {
    title: 'Scegli la cartella di salvataggio',
    defaultPath: path.dirname(percorsoFile),
    properties: ['openDirectory', 'createDirectory'],
  });
  const cartella = scelta.filePaths[0];
  if (scelta.canceled || !cartella) return { ok: false, annullato: true };

  const destinazione = path.join(cartella, NOME_FILE_DATI);
  if (path.resolve(destinazione) === path.resolve(percorsoFile)) {
    return { ok: false, errore: 'Questa è già la cartella in uso.' };
  }

  try {
    const esiste = await access(destinazione).then(
      () => true,
      () => false,
    );
    if (esiste) {
      const risposta = await dialog.showMessageBox(finestra, {
        type: 'question',
        title: 'File già presente',
        message: 'Nella cartella scelta esiste già un file di Personale Finance.',
        detail: 'Vuoi usare il file esistente oppure sostituirlo con i dati attuali?',
        buttons: ['Usa il file esistente', 'Sostituisci con i dati attuali', 'Annulla'],
        defaultId: 0,
        cancelId: 2,
      });
      if (risposta.response === 2) return { ok: false, annullato: true };
      if (risposta.response === 0) {
        const esistente = await leggiArchivioDaFile(destinazione);
        if (!esistente.ok) {
          return { ok: false, errore: `Il file esistente non è valido: ${esistente.errori[0]}` };
        }
        percorsoFile = destinazione;
        await scriviConfig(cartellaConfig(), { percorsoFile });
        return {
          ok: true,
          archivio: esistente.archivio,
          percorso: percorsoFile,
          messaggio: 'Caricati i dati dal file esistente nella nuova cartella.',
        };
      }
    }
    await salvaArchivio(destinazione, archivioCorrente as never);
    const caricato = await caricaArchivio(destinazione);
    percorsoFile = destinazione;
    await scriviConfig(cartellaConfig(), { percorsoFile });
    return {
      ok: true,
      archivio: caricato.archivio,
      percorso: percorsoFile,
      messaggio: 'Dati copiati nella nuova cartella. Il file precedente non è stato eliminato.',
    };
  } catch (errore) {
    return { ok: false, errore: messaggioErrore(errore) };
  }
}

async function apriCartella(): Promise<void> {
  shell.showItemInFolder(percorsoFile);
}

async function esportaBackup(archivioCorrente: unknown): Promise<EsitoEsportazione> {
  if (!finestra) return { ok: false, errore: 'Finestra non disponibile' };
  const scelta = await dialog.showSaveDialog(finestra, {
    title: 'Esporta backup',
    defaultPath: path.join(app.getPath('documents'), `personale-finance-backup-${oggiISO()}.json`),
    filters: [{ name: 'File JSON', extensions: ['json'] }],
  });
  if (scelta.canceled || !scelta.filePath) return { ok: false, annullato: true };
  try {
    const esito = validaArchivio(archivioCorrente);
    if (!esito.ok) return { ok: false, errore: esito.errori.slice(0, 3).join('; ') };
    await scriviFileAtomico(scelta.filePath, serializzaArchivio(esito.archivio));
    return { ok: true, percorso: scelta.filePath };
  } catch (errore) {
    return { ok: false, errore: messaggioErrore(errore) };
  }
}

async function importaJson(): Promise<EsitoCambio> {
  if (!finestra) return { ok: false, errore: 'Finestra non disponibile' };
  const scelta = await dialog.showOpenDialog(finestra, {
    title: 'Importa file JSON',
    properties: ['openFile'],
    filters: [{ name: 'File JSON', extensions: ['json'] }],
  });
  const file = scelta.filePaths[0];
  if (scelta.canceled || !file) return { ok: false, annullato: true };

  const esito = await leggiArchivioDaFile(file);
  if (!esito.ok) {
    return { ok: false, errore: `File non valido: ${esito.errori.slice(0, 3).join('; ')}` };
  }
  const conferma = await dialog.showMessageBox(finestra, {
    type: 'warning',
    title: 'Importa dati',
    message: 'Sostituire i dati attuali con quelli del file selezionato?',
    detail: 'I dati attuali vengono conservati nel file di backup (.bak) accanto al file dati.',
    buttons: ['Importa e sostituisci', 'Annulla'],
    defaultId: 1,
    cancelId: 1,
  });
  if (conferma.response !== 0) return { ok: false, annullato: true };

  try {
    await salvaArchivio(percorsoFile, esito.archivio);
    return {
      ok: true,
      archivio: esito.archivio,
      percorso: percorsoFile,
      messaggio: 'Dati importati correttamente.',
    };
  } catch (errore) {
    return { ok: false, errore: messaggioErrore(errore) };
  }
}

// ---------------------------------------------------------------- finestra

function creaFinestra(): void {
  finestra = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 640,
    title: 'Personale Finance',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });

  finestra.once('ready-to-show', () => finestra?.show());
  finestra.on('closed', () => {
    finestra = null;
  });

  // Nessuna nuova finestra e nessuna navigazione fuori dall'app; i link esterni si aprono nel browser.
  finestra.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });
  finestra.webContents.on('will-navigate', (evento, url) => {
    const consentito = URL_DEV ? url.startsWith(URL_DEV) : url.startsWith('file://');
    if (!consentito) evento.preventDefault();
  });

  if (URL_DEV) void finestra.loadURL(URL_DEV);
  else void finestra.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
}

const istanzaUnica = app.requestSingleInstanceLock();
if (!istanzaUnica) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (finestra) {
      if (finestra.isMinimized()) finestra.restore();
      finestra.focus();
    }
  });

  void app.whenReady().then(() => {
    if (app.isPackaged) Menu.setApplicationMenu(null);
    gestisci(CANALI.carica, carica);
    gestisci(CANALI.salva, salva);
    gestisci(CANALI.scegliCartella, scegliCartella);
    gestisci(CANALI.apriCartella, apriCartella);
    gestisci(CANALI.esportaBackup, esportaBackup);
    gestisci(CANALI.importaJson, importaJson);
    creaFinestra();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) creaFinestra();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
