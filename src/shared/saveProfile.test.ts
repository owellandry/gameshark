import { describe, expect, it } from 'vitest'
import type { SaveProfile } from './types'
import { createDefaultSaveProfile, hydrateSaveProfile } from './saveProfile'

describe('saveProfile', () => {
  it('fills missing fields when hydrating an old save', () => {
    const hydrated = hydrateSaveProfile({
      currentDay: 2,
      money: 420,
      upgrades: {
        xrayResolution: 1,
      },
    } as Partial<SaveProfile>)

    expect(hydrated.currentDay).toBe(2)
    expect(hydrated.money).toBe(420)
    expect(hydrated.upgrades.xrayResolution).toBe(1)
    expect(hydrated.upgrades.scanSpeed).toBe(0)
    expect(hydrated.stats.packagesResolved).toBe(0)
  })

  it('creates a stable default profile', () => {
    const profile = createDefaultSaveProfile()

    expect(profile.currentDay).toBe(1)
    expect(profile.money).toBeGreaterThan(0)
    expect(profile.reputation).toBe(50)
  })
})
