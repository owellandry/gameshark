import { createDefaultSaveProfile, hydrateSaveProfile } from '../shared/saveProfile'
import type { AppBridge, SaveProfile, SaveStorage } from '../shared/types'

declare global {
  interface Window {
    gameBridge?: AppBridge
  }
}

const localStorageKey = 'imspector-save-profile'

export function createSaveStorage(): SaveStorage {
  if (window.gameBridge) {
    return {
      load: async () => hydrateSaveProfile(await window.gameBridge!.loadSave()),
      save: async (profile: SaveProfile) =>
        hydrateSaveProfile(await window.gameBridge!.saveSave(profile)),
    }
  }

  return {
    async load() {
      const raw = window.localStorage.getItem(localStorageKey)

      if (!raw) {
        return createDefaultSaveProfile()
      }

      return hydrateSaveProfile(JSON.parse(raw) as Partial<SaveProfile>)
    },
    async save(profile) {
      window.localStorage.setItem(localStorageKey, JSON.stringify(profile))
      return profile
    },
  }
}
