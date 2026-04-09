import { DAY_CONFIGS } from '../shared/dayConfigs'
import type {
  DayConfig,
  InspectionCase,
  PackageContentItem,
  SaveProfile,
  ScannerReadout,
  UpgradeId,
} from '../shared/types'
import { CASE_LIBRARY } from './caseLibrary'

const caseById = new Map(CASE_LIBRARY.map((entry) => [entry.id, entry]))
const dayByNumber = new Map(DAY_CONFIGS.map((entry) => [entry.day, entry]))

function visibilityLabel(item: PackageContentItem, resolution: number) {
  if (resolution > 0 || !item.suspicious) {
    return item.label
  }

  return item.publicLabel
}

export function getDayConfig(day: number): DayConfig {
  return dayByNumber.get(day) ?? DAY_CONFIGS[DAY_CONFIGS.length - 1]
}

export function getCasesForDay(dayConfig: DayConfig): InspectionCase[] {
  return dayConfig.packageIds.map((id) => {
    const entry = caseById.get(id)

    if (!entry) {
      throw new Error(`Caso no encontrado: ${id}`)
    }

    return entry
  })
}

export function buildScannerReadout(
  inspectionCase: InspectionCase,
  saveProfile: SaveProfile,
): ScannerReadout {
  const xrayResolution = saveProfile.upgrades.xrayResolution
  const suspicionBoost =
    inspectionCase.truth.riskCategory === 'dangerous'
      ? 22
      : inspectionCase.truth.riskCategory === 'clean'
        ? -10
        : 12

  return {
    actualWeightKg: inspectionCase.truth.actualWeightKg,
    dimensionsCm: inspectionCase.visual.size.map((value) =>
      Math.round(value * 36),
    ) as [number, number, number],
    density: inspectionCase.truth.density,
    chemicalSignatures:
      xrayResolution > 0
        ? inspectionCase.truth.chemicalSignatures
        : inspectionCase.truth.chemicalSignatures.slice(0, 1),
    xrayObjects: inspectionCase.truth.contents.map((item) => ({
      id: item.id,
      label: visibilityLabel(item, xrayResolution),
      suspicion: item.suspicious ? 74 + xrayResolution * 14 : 18,
      visible: true,
    })),
    suspicionScore: Math.min(
      98,
      inspectionCase.manifest.suspicionBase + suspicionBoost + xrayResolution * 8,
    ),
    confidence: Math.min(96, 58 + xrayResolution * 24),
  }
}

export function getScanTimeCost(
  upgradeId: UpgradeId,
  saveProfile: SaveProfile,
): number {
  const speedLevel = saveProfile.upgrades.scanSpeed

  if (upgradeId === 'scanSpeed') {
    return Math.max(5, 11 - speedLevel * 3)
  }

  return Math.max(8, 14 - speedLevel * 3)
}
