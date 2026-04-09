import { app, BrowserWindow, ipcMain, shell } from 'electron'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { SaveProfile } from '../src/shared/types.js'
import {
  SAVE_FILE_VERSION,
  createDefaultSaveProfile,
  hydrateSaveProfile,
} from '../src/shared/saveProfile.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const rendererIndexPath = join(__dirname, '../../dist/index.html')

function getSavePath() {
  return join(app.getPath('userData'), 'save-profile.json')
}

async function readSaveProfile(): Promise<SaveProfile> {
  try {
    const file = await readFile(getSavePath(), 'utf8')
    return hydrateSaveProfile(JSON.parse(file) as Partial<SaveProfile>)
  } catch {
    return createDefaultSaveProfile()
  }
}

async function writeSaveProfile(profile: SaveProfile) {
  const savePath = getSavePath()
  await mkdir(dirname(savePath), { recursive: true })
  await writeFile(
    savePath,
    JSON.stringify({ ...profile, version: SAVE_FILE_VERSION }, null, 2),
    'utf8',
  )
}

async function createMainWindow() {
  const window = new BrowserWindow({
    width: 1600,
    height: 960,
    minWidth: 1280,
    minHeight: 780,
    backgroundColor: '#07121c',
    titleBarStyle: 'hiddenInset',
    webPreferences: {
      preload: join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: false,
    },
  })

  const devServerUrl = process.env.VITE_DEV_SERVER_URL

  if (devServerUrl) {
    await window.loadURL(devServerUrl)
    window.webContents.openDevTools({ mode: 'detach' })
    return
  }

  await window.loadFile(rendererIndexPath)
}

app.whenReady().then(async () => {
  ipcMain.handle('save:load', async () => readSaveProfile())
  ipcMain.handle('save:write', async (_event, profile: SaveProfile) => {
    await writeSaveProfile(profile)
    return profile
  })
  ipcMain.handle('app:getVersion', () => app.getVersion())
  ipcMain.handle('app:openExternal', async (_event, url: string) => {
    await shell.openExternal(url)
  })

  await createMainWindow()

  app.on('activate', async () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      await createMainWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
