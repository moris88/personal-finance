import { contextBridge, ipcRenderer } from 'electron';
import { type ApiPersonaleFinance, CANALI } from '../src/shared/ipc';

// Unica superficie esposta al renderer: nessun accesso diretto a Node/Electron.
const api: ApiPersonaleFinance = {
  desktop: true,
  carica: () => ipcRenderer.invoke(CANALI.carica),
  salva: (archivio) => ipcRenderer.invoke(CANALI.salva, archivio),
  scegliCartella: (archivio) => ipcRenderer.invoke(CANALI.scegliCartella, archivio),
  apriCartella: () => ipcRenderer.invoke(CANALI.apriCartella),
  esportaBackup: (archivio) => ipcRenderer.invoke(CANALI.esportaBackup, archivio),
  importaJson: () => ipcRenderer.invoke(CANALI.importaJson),
};

contextBridge.exposeInMainWorld('api', api);
