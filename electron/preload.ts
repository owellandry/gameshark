import { contextBridge, ipcRenderer } from 'electron'
import type { SaveProfile } from '../src/shared/types.js'

const gameBridge = {
  loadSave: () => ipcRenderer.invoke('save:load') as Promise<SaveProfile>,
  saveSave: (profile: SaveProfile) =>
    ipcRenderer.invoke('save:write', profile) as Promise<SaveProfile>,
  getAppVersion: () => ipcRenderer.invoke('app:getVersion') as Promise<string>,
  openExternal: (url: string) =>
    ipcRenderer.invoke('app:openExternal', url) as Promise<void>,
}

contextBridge.exposeInMainWorld('gameBridge', gameBridge)
