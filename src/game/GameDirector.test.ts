import { describe, expect, it } from 'vitest'
import { GameDirector } from './GameDirector'
import { createDefaultSaveProfile } from '../shared/saveProfile'

describe('GameDirector', () => {
  it('boots and starts a playable day', async () => {
    const director = new GameDirector(
      {
        load: async () => createDefaultSaveProfile(),
        save: async (profile) => profile,
      },
      async () => 'test-version',
    )

    await director.boot()
    director.continueGame()

    const state = director.getState()

    expect(state.phase).toBe('playing')
    expect(state.currentCase).not.toBeNull()
    expect(state.queue.length).toBeGreaterThan(0)
  })

  it('resolves a package and updates score', async () => {
    const director = new GameDirector(
      {
        load: async () => createDefaultSaveProfile(),
        save: async (profile) => profile,
      },
      async () => 'test-version',
    )

    await director.boot()
    director.continueGame()
    const before = director.getState().saveProfile.money

    await director.resolveDecision('approve')

    const state = director.getState()

    expect(state.latestOutcome).not.toBeNull()
    expect(state.packageResolved).toBe(true)
    expect(state.saveProfile.money).not.toBe(before)
    expect(state.dayOutcomes).toHaveLength(1)
  })
})
