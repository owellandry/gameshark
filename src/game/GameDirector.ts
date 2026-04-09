import { DAY_CONFIGS } from '../shared/dayConfigs'
import {
  createDefaultSaveProfile,
  hydrateSaveProfile,
} from '../shared/saveProfile'
import type {
  DayPenalty,
  DaySummary,
  Decision,
  DecisionOutcome,
  GameState,
  SaveProfile,
  SaveStorage,
  UpgradeId,
} from '../shared/types'
import {
  buildScannerReadout,
  getCasesForDay,
  getDayConfig,
  getScanTimeCost,
} from './PackageSystem'
import { applyUpgrade, canPurchaseUpgrade } from './ProgressionSystem'
import { evaluateDecision } from './RulesEngine'

type Listener = () => void

const DECISION_COST: Record<Decision, number> = {
  approve: 4,
  reject: 4,
  open: 16,
}

function createState(saveProfile: SaveProfile): GameState {
  return {
    phase: 'boot',
    appVersion: '0.0.0',
    saveProfile,
    dayConfig: null,
    queue: [],
    currentCaseIndex: 0,
    currentCase: null,
    remainingTimeSeconds: 0,
    inspectionStep: 'exterior',
    metricsScanned: false,
    xrayScanned: false,
    currentReadout: null,
    latestOutcome: null,
    dayOutcomes: [],
    summary: null,
    availableUpgrades: [],
    packageResolved: false,
    hint: 'Cargando estación...',
  }
}

function cloneSaveProfile(saveProfile: SaveProfile): SaveProfile {
  return hydrateSaveProfile(structuredClone(saveProfile))
}

function clampReputation(value: number) {
  return Math.max(0, Math.min(100, value))
}

function formatHint(remainingTimeSeconds: number) {
  if (remainingTimeSeconds > 140) {
    return 'Turno estable. Puedes darte el lujo de verificar dos veces.'
  }

  if (remainingTimeSeconds > 80) {
    return 'La cinta aprieta. Escanea solo cuando algo no cuadre.'
  }

  return 'Turno caliente. Cada segundo cuenta y la cola se está cerrando.'
}

export class GameDirector {
  private state = createState(createDefaultSaveProfile())

  private listeners = new Set<Listener>()

  constructor(
    private readonly storage: SaveStorage,
    private readonly getAppVersion: () => Promise<string>,
  ) {}

  subscribe(listener: Listener) {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  getState() {
    return this.state
  }

  private emit() {
    for (const listener of this.listeners) {
      listener()
    }
  }

  private setState(updater: (state: GameState) => GameState) {
    this.state = updater(this.state)
    this.emit()
  }

  private async persistSaveProfile(saveProfile: SaveProfile) {
    const persisted = await this.storage.save(saveProfile)
    this.setState((state) => ({
      ...state,
      saveProfile: persisted,
    }))
  }

  async boot() {
    const [saveProfile, appVersion] = await Promise.all([
      this.storage.load(),
      this.getAppVersion(),
    ])

    this.setState((state) => ({
      ...state,
      phase: 'menu',
      appVersion,
      saveProfile: cloneSaveProfile(saveProfile),
      hint: 'MegaEnvíos te necesita. Revisa la bodega y entra al turno.',
    }))
  }

  async startNewGame() {
    const profile = createDefaultSaveProfile()
    this.setState((state) => ({
      ...state,
      saveProfile: profile,
    }))
    await this.persistSaveProfile(profile)
    this.startDay(profile.currentDay, profile)
  }

  continueGame() {
    this.startDay(this.state.saveProfile.currentDay)
  }

  private startDay(day: number, profileOverride?: SaveProfile) {
    const saveProfile = profileOverride ?? this.state.saveProfile
    const dayConfig = getDayConfig(day)
    const queue = getCasesForDay(dayConfig)
    const currentCase = queue[0] ?? null

    this.setState((state) => ({
      ...state,
      phase: 'playing',
      dayConfig,
      queue,
      currentCaseIndex: 0,
      currentCase,
      remainingTimeSeconds: dayConfig.totalTimeSeconds,
      inspectionStep: 'exterior',
      metricsScanned: false,
      xrayScanned: false,
      currentReadout:
        currentCase === null ? null : buildScannerReadout(currentCase, saveProfile),
      latestOutcome: null,
      dayOutcomes: [],
      summary: null,
      availableUpgrades: dayConfig.upgrades,
      packageResolved: false,
      hint: dayConfig.ambientMessage,
    }))
  }

  private transitionToCase(index: number) {
    const currentCase = this.state.queue[index] ?? null

    this.setState((state) => ({
      ...state,
      currentCaseIndex: index,
      currentCase,
      inspectionStep: 'exterior',
      metricsScanned: false,
      xrayScanned: false,
      currentReadout:
        currentCase === null
          ? null
          : buildScannerReadout(currentCase, state.saveProfile),
      latestOutcome: null,
      packageResolved: false,
      hint:
        currentCase === null
          ? 'La cinta se vació por ahora.'
          : `${currentCase.title}: empieza por lo que ves y decide cuánto profundizar.`,
    }))
  }

  private consumeTime(seconds: number) {
    const remaining = Math.max(0, this.state.remainingTimeSeconds - seconds)

    this.setState((state) => ({
      ...state,
      remainingTimeSeconds: remaining,
      hint: formatHint(remaining),
    }))
  }

  scanMetrics() {
    if (
      this.state.phase !== 'playing' ||
      this.state.currentCase === null ||
      this.state.packageResolved ||
      this.state.metricsScanned
    ) {
      return
    }

    this.consumeTime(getScanTimeCost('scanSpeed', this.state.saveProfile))
    this.setState((state) => ({
      ...state,
      metricsScanned: true,
      inspectionStep: 'metrics',
      hint:
        'Peso y medidas listos. Compara lo declarado con la caja real antes de actuar.',
    }))
  }

  scanXRay() {
    if (
      this.state.phase !== 'playing' ||
      this.state.currentCase === null ||
      this.state.packageResolved ||
      this.state.xrayScanned
    ) {
      return
    }

    this.consumeTime(getScanTimeCost('xrayResolution', this.state.saveProfile))
    this.setState((state) => ({
      ...state,
      xrayScanned: true,
      inspectionStep: 'xray',
      hint:
        'Rayos X cargados. Mira densidades, químicos y cualquier forma que no cuadre.',
    }))
  }

  async resolveDecision(decision: Decision) {
    if (
      this.state.phase !== 'playing' ||
      this.state.currentCase === null ||
      this.state.packageResolved
    ) {
      return
    }

    const outcome = evaluateDecision(this.state.currentCase, decision)
    const updatedProfile = cloneSaveProfile(this.state.saveProfile)
    this.applyOutcomeToProfile(updatedProfile, outcome)

    this.consumeTime(DECISION_COST[decision])
    this.setState((state) => ({
      ...state,
      saveProfile: updatedProfile,
      latestOutcome: outcome,
      dayOutcomes: [...state.dayOutcomes, outcome],
      inspectionStep: decision === 'open' ? 'manual' : state.inspectionStep,
      packageResolved: true,
      hint: outcome.recommendedAction,
    }))

    await this.persistSaveProfile(updatedProfile)
  }

  private applyOutcomeToProfile(
    saveProfile: SaveProfile,
    outcome: DecisionOutcome,
  ) {
    saveProfile.money += outcome.moneyDelta
    saveProfile.reputation = clampReputation(
      saveProfile.reputation + outcome.reputationDelta,
    )
    saveProfile.stats.packagesResolved += 1
    saveProfile.stats.moneyEarned += outcome.moneyDelta

    if (outcome.kind === 'correct') {
      saveProfile.stats.correct += 1
      return
    }

    if (outcome.kind === 'false_positive') {
      saveProfile.stats.falsePositive += 1
      return
    }

    if (outcome.kind === 'false_negative') {
      saveProfile.stats.falseNegative += 1
      return
    }

    saveProfile.stats.escalated += 1
  }

  async nextPackage() {
    if (this.state.phase !== 'playing') {
      return
    }

    const nextIndex = this.state.currentCaseIndex + 1

    if (this.state.remainingTimeSeconds <= 0 || nextIndex >= this.state.queue.length) {
      await this.finishDay()
      return
    }

    this.transitionToCase(nextIndex)
  }

  private buildUnresolvedPenalty(): DayPenalty {
    const resolvedCount = this.state.dayOutcomes.length
    const unresolvedPackages = Math.max(0, this.state.queue.length - resolvedCount)

    if (unresolvedPackages === 0) {
      return {
        unresolvedPackages: 0,
        moneyDelta: 0,
        reputationDelta: 0,
      }
    }

    return {
      unresolvedPackages,
      moneyDelta: -unresolvedPackages * 35,
      reputationDelta: -unresolvedPackages * 2,
    }
  }

  private async finishDay() {
    const penalty = this.buildUnresolvedPenalty()
    const updatedProfile = cloneSaveProfile(this.state.saveProfile)
    updatedProfile.money += penalty.moneyDelta
    updatedProfile.reputation = clampReputation(
      updatedProfile.reputation + penalty.reputationDelta,
    )

    const completedDay = this.state.dayConfig?.day ?? updatedProfile.currentDay
    const nextUnlockedDay = Math.min(DAY_CONFIGS.length, completedDay + 1)
    updatedProfile.currentDay = nextUnlockedDay
    updatedProfile.highestDayUnlocked = Math.max(
      updatedProfile.highestDayUnlocked,
      nextUnlockedDay,
    )

    const reviewedCount = this.state.dayOutcomes.length
    const goodCalls = this.state.dayOutcomes.filter(
      (entry) => entry.kind === 'correct' || entry.kind === 'escalated',
    ).length
    const accuracy = reviewedCount === 0 ? 0 : goodCalls / reviewedCount

    const purchasedUpgradeIds = Object.entries(updatedProfile.upgrades)
      .filter(([, value]) => value > 0)
      .map(([key]) => key as UpgradeId)

    const summary: DaySummary = {
      day: completedDay,
      label: this.state.dayConfig?.label ?? 'Turno cerrado',
      outcomes: this.state.dayOutcomes,
      penalty,
      moneyAfterDay: updatedProfile.money,
      reputationAfterDay: updatedProfile.reputation,
      accuracy,
      availableUpgrades: this.state.availableUpgrades,
      purchasedUpgradeIds,
    }

    this.setState((state) => ({
      ...state,
      phase:
        completedDay >= DAY_CONFIGS.length ? 'campaignComplete' : 'daySummary',
      summary,
      saveProfile: updatedProfile,
      hint:
        penalty.unresolvedPackages > 0
          ? 'La cinta cerró con paquetes pendientes. Revisa el resumen y mejora tu ritmo.'
          : 'Turno cerrado. Tienes margen para ajustar la estación antes del siguiente día.',
    }))

    await this.persistSaveProfile(updatedProfile)
  }

  async purchaseUpgrade(upgradeId: UpgradeId) {
    if (this.state.summary === null) {
      return
    }

    const offer = this.state.summary.availableUpgrades.find(
      (entry) => entry.id === upgradeId,
    )

    if (!offer || !canPurchaseUpgrade(this.state.saveProfile, offer)) {
      return
    }

    const updatedProfile = applyUpgrade(this.state.saveProfile, offer.id, offer.cost)

    this.setState((state) => ({
      ...state,
      saveProfile: updatedProfile,
      summary:
        state.summary === null
          ? null
          : {
              ...state.summary,
              moneyAfterDay: updatedProfile.money,
              purchasedUpgradeIds: [...state.summary.purchasedUpgradeIds, offer.id],
            },
    }))

    await this.persistSaveProfile(updatedProfile)
  }

  startNextDay() {
    const nextDay = Math.min(
      DAY_CONFIGS.length,
      (this.state.dayConfig?.day ?? this.state.saveProfile.currentDay) + 1,
    )
    this.startDay(nextDay)
  }

  returnToMenu() {
    this.setState((state) => ({
      ...state,
      phase: 'menu',
      dayConfig: null,
      queue: [],
      currentCase: null,
      currentCaseIndex: 0,
      remainingTimeSeconds: 0,
      inspectionStep: 'exterior',
      metricsScanned: false,
      xrayScanned: false,
      currentReadout: null,
      latestOutcome: null,
      dayOutcomes: [],
      summary: null,
      packageResolved: false,
      hint: 'La estación quedó en pausa. Puedes volver al turno cuando quieras.',
    }))
  }
}
