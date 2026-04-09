import type { SaveProfile, UpgradeId, UpgradeOffer } from '../shared/types'

export function canPurchaseUpgrade(
  saveProfile: SaveProfile,
  offer: UpgradeOffer,
): boolean {
  return saveProfile.money >= offer.cost && saveProfile.upgrades[offer.id] === 0
}

export function applyUpgrade(
  saveProfile: SaveProfile,
  upgradeId: UpgradeId,
  cost: number,
): SaveProfile {
  return {
    ...saveProfile,
    money: saveProfile.money - cost,
    upgrades: {
      ...saveProfile.upgrades,
      [upgradeId]: 1,
    },
  }
}
