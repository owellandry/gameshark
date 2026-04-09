import { useEffect, useState, useSyncExternalStore } from 'react'
import { GameDirector } from '../game/GameDirector'
import type { GameState } from '../shared/types'
import { createSaveStorage } from './storage'

function createDirector() {
  const storage = createSaveStorage()
  const getAppVersion = () =>
    window.gameBridge?.getAppVersion() ?? Promise.resolve('web-preview')

  return new GameDirector(storage, getAppVersion)
}

export function useGameDirector(): GameDirector {
  const [director] = useState(createDirector)

  useEffect(() => {
    void director.boot()
  }, [director])

  return director
}

export function useGameState(director: GameDirector): GameState {
  return useSyncExternalStore(
    (listener) => director.subscribe(listener),
    () => director.getState(),
    () => director.getState(),
  )
}
