export type RiskCategory = 'clean' | 'contraband' | 'misdeclared' | 'dangerous'
export type UpgradeId = 'xrayResolution' | 'scanSpeed'
export type InspectionStep = 'exterior' | 'metrics' | 'xray' | 'manual'
export type Decision = 'approve' | 'reject' | 'open'
export type OutcomeKind =
  | 'correct'
  | 'false_positive'
  | 'false_negative'
  | 'escalated'

export interface PackageManifest {
  sender: string
  recipient: string
  declaredCategory: string
  declaredWeightKg: number
  labels: string[]
  suspicionBase: number
  declaredContents: string[]
}

export interface PackageContentItem {
  id: string
  label: string
  publicLabel: string
  shape: 'box' | 'cylinder' | 'capsule' | 'crate'
  size: [number, number, number]
  color: string
  suspicious: boolean
}

export interface PackageTruth {
  riskCategory: RiskCategory
  actualWeightKg: number
  chemicalSignatures: string[]
  density: 'baja' | 'media' | 'alta'
  hiddenFlags: string[]
  contents: PackageContentItem[]
}

export interface ScannerXRayObject {
  id: string
  label: string
  suspicion: number
  visible: boolean
}

export interface ScannerReadout {
  actualWeightKg: number
  dimensionsCm: [number, number, number]
  density: PackageTruth['density']
  chemicalSignatures: string[]
  xrayObjects: ScannerXRayObject[]
  suspicionScore: number
  confidence: number
}

export interface PackageVisual {
  shellColor: string
  tapeColor: string
  accentColor: string
  size: [number, number, number]
  labelText: string
}

export interface InspectionCase {
  id: string
  title: string
  manifest: PackageManifest
  truth: PackageTruth
  visual: PackageVisual
  flavorText: string
}

export interface UpgradeOffer {
  id: UpgradeId
  name: string
  description: string
  cost: number
}

export interface DayConfig {
  day: number
  label: string
  packageIds: string[]
  totalTimeSeconds: number
  targetAccuracy: number
  ambientMessage: string
  upgrades: UpgradeOffer[]
}

export interface SaveStats {
  correct: number
  falsePositive: number
  falseNegative: number
  escalated: number
  packagesResolved: number
  moneyEarned: number
}

export interface SaveProfile {
  version: number
  currentDay: number
  highestDayUnlocked: number
  money: number
  reputation: number
  upgrades: Record<UpgradeId, number>
  stats: SaveStats
}

export interface DecisionOutcome {
  caseId: string
  decision: Decision
  kind: OutcomeKind
  moneyDelta: number
  reputationDelta: number
  event: string
  message: string
  recommendedAction: string
}

export interface DayPenalty {
  unresolvedPackages: number
  moneyDelta: number
  reputationDelta: number
}

export interface DaySummary {
  day: number
  label: string
  outcomes: DecisionOutcome[]
  penalty: DayPenalty
  moneyAfterDay: number
  reputationAfterDay: number
  accuracy: number
  availableUpgrades: UpgradeOffer[]
  purchasedUpgradeIds: UpgradeId[]
}

export interface GameState {
  phase: 'boot' | 'menu' | 'playing' | 'daySummary' | 'campaignComplete'
  appVersion: string
  saveProfile: SaveProfile
  dayConfig: DayConfig | null
  queue: InspectionCase[]
  currentCaseIndex: number
  currentCase: InspectionCase | null
  remainingTimeSeconds: number
  inspectionStep: InspectionStep
  metricsScanned: boolean
  xrayScanned: boolean
  currentReadout: ScannerReadout | null
  latestOutcome: DecisionOutcome | null
  dayOutcomes: DecisionOutcome[]
  summary: DaySummary | null
  availableUpgrades: UpgradeOffer[]
  packageResolved: boolean
  hint: string
}

export interface SaveStorage {
  load(): Promise<SaveProfile>
  save(profile: SaveProfile): Promise<SaveProfile>
}

export interface AppBridge {
  loadSave(): Promise<SaveProfile>
  saveSave(profile: SaveProfile): Promise<SaveProfile>
  getAppVersion(): Promise<string>
  openExternal(url: string): Promise<void>
}
