import type { SaveProfile } from './types.js'

export const SAVE_FILE_VERSION = 1

export function createDefaultSaveProfile(): SaveProfile {
  return {
    version: SAVE_FILE_VERSION,
    currentDay: 1,
    highestDayUnlocked: 1,
    money: 320,
    reputation: 50,
    upgrades: {
      scanSpeed: 0,
      xrayResolution: 0,
    },
    stats: {
      correct: 0,
      falsePositive: 0,
      falseNegative: 0,
      escalated: 0,
      packagesResolved: 0,
      moneyEarned: 0,
    },
  }
}

export function hydrateSaveProfile(
  partial?: Partial<SaveProfile> | null,
): SaveProfile {
  const fallback = createDefaultSaveProfile()

  if (!partial) {
    return fallback
  }

  return {
    version: SAVE_FILE_VERSION,
    currentDay: partial.currentDay ?? fallback.currentDay,
    highestDayUnlocked:
      partial.highestDayUnlocked ?? fallback.highestDayUnlocked,
    money: partial.money ?? fallback.money,
    reputation: partial.reputation ?? fallback.reputation,
    upgrades: {
      scanSpeed: partial.upgrades?.scanSpeed ?? fallback.upgrades.scanSpeed,
      xrayResolution:
        partial.upgrades?.xrayResolution ?? fallback.upgrades.xrayResolution,
    },
    stats: {
      correct: partial.stats?.correct ?? fallback.stats.correct,
      falsePositive:
        partial.stats?.falsePositive ?? fallback.stats.falsePositive,
      falseNegative:
        partial.stats?.falseNegative ?? fallback.stats.falseNegative,
      escalated: partial.stats?.escalated ?? fallback.stats.escalated,
      packagesResolved:
        partial.stats?.packagesResolved ?? fallback.stats.packagesResolved,
      moneyEarned: partial.stats?.moneyEarned ?? fallback.stats.moneyEarned,
    },
  }
}
