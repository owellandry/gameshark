import { useEffect, useMemo, useRef, useState } from 'react'
import './App.css'
import { AudioCuePlayer } from './game/audioCue'
import { createPackageLabelDataUrl } from './game/models/createPackageLabelTexture'
import { SceneController } from './game/SceneController'
import type { Decision, GameState, UpgradeId } from './shared/types'
import { useGameDirector, useGameState } from './ui/useGameDirector'

function formatClock(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes.toString().padStart(2, '0')}:${seconds
    .toString()
    .padStart(2, '0')}`
}

function Viewport({
  state,
  packageFocused,
  onPackageFocusChange,
}: {
  state: GameState
  packageFocused: boolean
  onPackageFocusChange: (focused: boolean) => void
}) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const controllerRef = useRef<SceneController | null>(null)
  const onPackageFocusChangeRef = useRef(onPackageFocusChange)

  useEffect(() => {
    onPackageFocusChangeRef.current = onPackageFocusChange
  }, [onPackageFocusChange])

  useEffect(() => {
    if (!containerRef.current) {
      return
    }

    controllerRef.current = new SceneController(containerRef.current, {
      onPackageFocusChange: (focused) => onPackageFocusChangeRef.current(focused),
    })

    return () => {
      controllerRef.current?.dispose()
      controllerRef.current = null
    }
  }, [])

  useEffect(() => {
    controllerRef.current?.update(state)
  }, [state])

  useEffect(() => {
    controllerRef.current?.setPackageFocus(packageFocused)
  }, [packageFocused])

  return <div className="viewport" ref={containerRef} />
}

function LabelViewerOverlay({
  state,
  focused,
  onClose,
}: {
  state: GameState
  focused: boolean
  onClose: () => void
}) {
  const currentCase = state.currentCase
  const labelImage = useMemo(() => {
    if (!currentCase) {
      return ''
    }

    return createPackageLabelDataUrl(currentCase, currentCase.visual.accentColor)
  }, [currentCase])

  if (!currentCase) {
    return null
  }

  return (
    <div
      aria-hidden={!focused}
      className={`label-viewer-overlay ${focused ? 'is-active' : ''}`}
    >
      <div className="label-viewer-shell">
        <div className="label-viewer-chrome">
          <div>
            <div className="pill">Lectura de Guia</div>
            <h3>Etiqueta ampliada</h3>
            <p className="muted">
              Revisa tracking, sello, bloque de ruta y consistencia visual.
            </p>
          </div>
          <button className="secondary-button label-close-button" onClick={onClose}>
            CERRAR
          </button>
        </div>
        <div className="label-viewer-stage">
          <img
            className="label-viewer-image"
            src={labelImage}
            alt={`Etiqueta del paquete ${currentCase.title}`}
          />
        </div>
      </div>
    </div>
  )
}

function OutcomeCard({ state }: { state: GameState }) {
  if (!state.latestOutcome) {
    return null
  }

  const tone =
    state.latestOutcome.kind === 'correct' || state.latestOutcome.kind === 'escalated'
      ? 'tone-good'
      : 'tone-bad'

  return (
    <div className={`outcome-card ${tone}`}>
      <div className="pill">{state.latestOutcome.event.replaceAll('-', ' ')}</div>
      <h3>{state.latestOutcome.message}</h3>
      <p>{state.latestOutcome.recommendedAction}</p>
      <div className="outcome-stats">
        <span>
          {state.latestOutcome.moneyDelta >= 0 ? '+' : ''}
          {state.latestOutcome.moneyDelta} CR
        </span>
        <span>
          {state.latestOutcome.reputationDelta >= 0 ? '+' : ''}
          {state.latestOutcome.reputationDelta} REP
        </span>
      </div>
    </div>
  )
}

function MenuScreen({
  state,
  onContinue,
  onNewGame,
}: {
  state: GameState
  onContinue: () => void
  onNewGame: () => void
}) {
  return (
    <section className="menu-screen">
      <div className="hero-section">
        <div className="pill">SISTEMA OPERATIVO MEGAENVÍOS v{state.appVersion}</div>
        <h1>IMSPECTOR</h1>
        <p>
          Inspecciona encomiendas en una bodega de alta seguridad, detecta contrabando y
          sobrevive turnos cada vez más tensos.
        </p>
        <div className="menu-actions">
          <button className="primary-button" onClick={onContinue}>
            CONTINUAR DÍA {state.saveProfile.currentDay}
          </button>
          <button className="secondary-button" onClick={onNewGame}>
            REINICIAR OPERACIÓN
          </button>
        </div>
      </div>

      <div className="menu-grid">
        <article>
          <h2>Estado de inspector</h2>
          <dl className="stat-grid">
            <div>
              <dt>Créditos</dt>
              <dd>{state.saveProfile.money} CR</dd>
            </div>
            <div>
              <dt>Reputación</dt>
              <dd>{state.saveProfile.reputation}</dd>
            </div>
            <div>
              <dt>Casos resueltos</dt>
              <dd>{state.saveProfile.stats.packagesResolved}</dd>
            </div>
            <div>
              <dt>Nivel de acceso</dt>
              <dd>Estación Fija</dd>
            </div>
          </dl>
        </article>

        <article>
          <h2>Hardware instalado</h2>
          <ul className="plain-list">
            <li>
              <span className="muted">Rayos X HD:</span>{' '}
              {state.saveProfile.upgrades.xrayResolution ? 'Activo' : 'Pendiente'}
            </li>
            <li>
              <span className="muted">Escáner Turbo:</span>{' '}
              {state.saveProfile.upgrades.scanSpeed ? 'Activo' : 'Pendiente'}
            </li>
          </ul>
        </article>
      </div>
    </section>
  )
}

function DaySummaryScreen({
  state,
  onPurchase,
  onNextDay,
  onRestart,
}: {
  state: GameState
  onPurchase: (upgradeId: UpgradeId) => void
  onNextDay: () => void
  onRestart: () => void
}) {
  if (!state.summary) {
    return null
  }

  const isCampaignComplete = state.phase === 'campaignComplete'

  return (
    <section className="summary-screen">
      <div className="hero-section">
        <div className="pill">{state.summary.label}</div>
        <h1>{isCampaignComplete ? 'OPERACIÓN COMPLETADA' : 'REPORTE DEL TURNO'}</h1>
        <p>
          Precisión {(state.summary.accuracy * 100).toFixed(0)}% · Saldo{' '}
          {state.summary.moneyAfterDay} CR · Reputación{' '}
          {state.summary.reputationAfterDay}
        </p>
        
        <div className="summary-metrics" style={{ marginTop: '24px' }}>
          <div className="manifest-grid">
            <div>
              <span>Resoluciones Correctas</span>
              <strong>
                {
                  state.summary.outcomes.filter(
                    (entry) => entry.kind === 'correct' || entry.kind === 'escalated',
                  ).length
                }
              </strong>
            </div>
            <div>
              <span>Errores Críticos</span>
              <strong>
                {
                  state.summary.outcomes.filter(
                    (entry) =>
                      entry.kind === 'false_positive' || entry.kind === 'false_negative',
                  ).length
                }
              </strong>
            </div>
            <div>
              <span>Omisiones</span>
              <strong>{state.summary.penalty.unresolvedPackages}</strong>
            </div>
          </div>
        </div>

        <div className="menu-actions">
          {isCampaignComplete ? (
            <button className="primary-button" onClick={onRestart}>
              REINICIAR OPERACIÓN
            </button>
          ) : (
            <button className="primary-button" onClick={onNextDay}>
              INICIAR SIGUIENTE TURNO
            </button>
          )}
        </div>
      </div>

      {state.summary.availableUpgrades.length > 0 && (
        <div className="menu-grid" style={{ borderTop: 'none', paddingTop: '24px' }}>
          <article>
            <h2>Mercado de Mejoras</h2>
            <div className="upgrade-grid">
              {state.summary.availableUpgrades.map((upgrade) => {
                const owned = state.summary?.purchasedUpgradeIds.includes(upgrade.id)
                const affordable = state.saveProfile.money >= upgrade.cost
                return (
                  <article className="upgrade-card" key={upgrade.id}>
                    <div className="pill">{upgrade.cost} CR</div>
                    <h3>{upgrade.name}</h3>
                    <p>{upgrade.description}</p>
                    <button
                      className="secondary-button"
                      disabled={owned || !affordable}
                      onClick={() => onPurchase(upgrade.id)}
                    >
                      {owned
                        ? 'INSTALADO'
                        : affordable
                          ? 'COMPRAR MEJORA'
                          : 'FONDOS INSUFICIENTES'}
                    </button>
                  </article>
                )
              })}
            </div>
          </article>
        </div>
      )}
    </section>
  )
}

function App() {
  const director = useGameDirector()
  const state = useGameState(director)
  const audioRef = useRef(new AudioCuePlayer())
  const [packageFocused, setPackageFocused] = useState(false)
  const lastSignals = useRef({
    metrics: false,
    xray: false,
    outcomeId: '',
  })

  useEffect(() => {
    if (state.metricsScanned && !lastSignals.current.metrics) {
      audioRef.current.play('scan')
    }

    if (state.xrayScanned && !lastSignals.current.xray) {
      audioRef.current.play('scan')
    }

    if (state.latestOutcome) {
      const outcomeId = `${state.latestOutcome.caseId}:${state.latestOutcome.decision}`

      if (outcomeId !== lastSignals.current.outcomeId) {
        audioRef.current.play(
          state.latestOutcome.kind === 'correct' || state.latestOutcome.kind === 'escalated'
            ? state.latestOutcome.decision === 'open'
              ? 'open'
              : 'decision-good'
            : 'decision-bad',
        )
      }

      lastSignals.current.outcomeId = outcomeId
    } else {
      lastSignals.current.outcomeId = ''
    }

    lastSignals.current.metrics = state.metricsScanned
    lastSignals.current.xray = state.xrayScanned
  }, [state.metricsScanned, state.xrayScanned, state.latestOutcome])

  const visibleContents = useMemo(() => {
    if (!state.currentCase) {
      return []
    }

    if (state.inspectionStep === 'manual') {
      return state.currentCase.truth.contents.map((item) => item.label)
    }

    if (!state.xrayScanned || !state.currentReadout) {
      return []
    }

    return state.currentReadout.xrayObjects.map((item) => item.label)
  }, [state.currentCase, state.currentReadout, state.inspectionStep, state.xrayScanned])

  if (state.phase === 'boot') {
    return <main className="loading-screen">Inicializando bodega...</main>
  }

  if (state.phase === 'menu') {
    return (
      <main className="app-shell">
        <MenuScreen
          state={state}
          onContinue={() => director.continueGame()}
          onNewGame={() => void director.startNewGame()}
        />
      </main>
    )
  }

  if (state.phase === 'daySummary' || state.phase === 'campaignComplete') {
    return (
      <main className="app-shell">
        <DaySummaryScreen
          state={state}
          onPurchase={(upgradeId) => void director.purchaseUpgrade(upgradeId)}
          onNextDay={() => director.startNextDay()}
          onRestart={() => void director.startNewGame()}
        />
      </main>
    )
  }

  const packageProgress = `${state.currentCaseIndex + 1}/${state.queue.length}`

  return (
    <main className="app-shell play-layout">
      <aside className="panel panel-left">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Turno</span>
            <h2>{state.dayConfig?.label}</h2>
          </div>
          <div className="clock">{formatClock(state.remainingTimeSeconds)}</div>
        </div>

        <article className="card">
          <div className="card-header">
            <span className="eyebrow">Paquete actual</span>
            <strong>{packageProgress}</strong>
          </div>
          <h3>{state.currentCase?.title}</h3>
          <p className="muted">{state.currentCase?.flavorText}</p>
          <div className="manifest-grid">
            <div>
              <span>Remitente</span>
              <strong>{state.currentCase?.manifest.sender}</strong>
            </div>
            <div>
              <span>Destino</span>
              <strong>{state.currentCase?.manifest.recipient}</strong>
            </div>
            <div>
              <span>Categoría</span>
              <strong>{state.currentCase?.manifest.declaredCategory}</strong>
            </div>
            <div>
              <span>Peso declarado</span>
              <strong>{state.currentCase?.manifest.declaredWeightKg.toFixed(1)} kg</strong>
            </div>
          </div>
          <ul className="tag-row">
            {state.currentCase?.manifest.labels.map((label) => (
              <li key={label}>{label}</li>
            ))}
          </ul>
        </article>

        <article className="card">
          <div className="card-header">
            <span className="eyebrow">Escáneres</span>
            <strong>Lecturas</strong>
          </div>
          <div className="readout">
            <div>
              <span>Peso real</span>
              <strong>
                {state.metricsScanned && state.currentReadout
                  ? `${state.currentReadout.actualWeightKg.toFixed(1)} kg`
                  : 'Pendiente'}
              </strong>
            </div>
            <div>
              <span>Dimensiones</span>
              <strong>
                {state.metricsScanned && state.currentReadout
                  ? `${state.currentReadout.dimensionsCm.join(' x ')} cm`
                  : 'Pendiente'}
              </strong>
            </div>
            <div>
              <span>Densidad</span>
              <strong>
                {state.xrayScanned && state.currentReadout
                  ? state.currentReadout.density
                  : 'Pendiente'}
              </strong>
            </div>
            <div>
              <span>Químicos</span>
              <strong>
                {state.xrayScanned && state.currentReadout
                  ? state.currentReadout.chemicalSignatures.join(', ')
                  : 'Pendiente'}
              </strong>
            </div>
            <div>
              <span>Sospecha IA</span>
              <strong>
                {state.xrayScanned && state.currentReadout
                  ? `${state.currentReadout.suspicionScore}%`
                  : 'Pendiente'}
              </strong>
            </div>
            <div>
              <span>Confianza</span>
              <strong>
                {state.xrayScanned && state.currentReadout
                  ? `${state.currentReadout.confidence}%`
                  : 'Pendiente'}
              </strong>
            </div>
          </div>
        </article>
      </aside>

      <section className="stage-panel">
        <Viewport
          state={state}
          packageFocused={packageFocused}
          onPackageFocusChange={setPackageFocused}
        />
        <div className="stage-overlay">
          <div className="overlay-top">
            <div className="mini-card">
              <span>Fondos</span>
              <strong>{state.saveProfile.money}</strong>
            </div>
            <div className="mini-card">
              <span>Reputación</span>
              <strong>{state.saveProfile.reputation}</strong>
            </div>
            <div className="mini-card">
              <span>Pista operativa</span>
              <strong>{state.hint}</strong>
            </div>
          </div>
          {state.currentCase ? (
            <LabelViewerOverlay
              state={state}
              focused={packageFocused}
              onClose={() => setPackageFocused(false)}
            />
          ) : null}
          <OutcomeCard state={state} />
        </div>
      </section>

      <aside className="panel panel-right">
        <article className="card">
          <div className="card-header">
            <span className="eyebrow">Operación</span>
            <strong>{state.inspectionStep}</strong>
          </div>
          <div className="button-stack">
            <button
              className="secondary-button"
              onClick={() => director.scanMetrics()}
              disabled={state.metricsScanned || state.packageResolved}
            >
              ESCANEAR PESO Y MEDIDAS
            </button>
            <button
              className="secondary-button"
              onClick={() => director.scanXRay()}
              disabled={state.xrayScanned || state.packageResolved}
            >
              ACTIVAR RAYOS X
            </button>
          </div>
          <p className="muted">
            Haz click en la caja para acercarla y revisar la guia. Arrastra para
            rotarla. El modo manual se activa cuando escalas una apertura.
          </p>
        </article>

        <article className="card">
          <div className="card-header">
            <span className="eyebrow">Contenido visible</span>
            <strong>{visibleContents.length}</strong>
          </div>
          {visibleContents.length > 0 ? (
            <ul className="plain-list">
              {visibleContents.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : (
            <p className="muted">Todavía no hay suficiente información en pantalla.</p>
          )}
        </article>

        <article className="card">
          <div className="card-header">
            <span className="eyebrow">Resolver caso</span>
            <strong>Decisión final</strong>
          </div>
          <div className="button-stack">
            {(['approve', 'reject', 'open'] as Decision[]).map((decision) => (
              <button
                key={decision}
                className={`secondary-button action-${decision}`}
                disabled={state.packageResolved}
                onClick={() => void director.resolveDecision(decision)}
              >
                {decision === 'approve'
                  ? 'APROBAR ENVÍO'
                  : decision === 'reject'
                    ? 'RECHAZAR ENVÍO'
                    : 'ABRIR E INVESTIGAR'}
              </button>
            ))}
          </div>
          {state.packageResolved ? (
            <button
              className="primary-button full-width"
              onClick={() => void director.nextPackage()}
            >
              {state.currentCaseIndex + 1 >= state.queue.length ||
              state.remainingTimeSeconds <= 0
                ? 'CERRAR TURNO'
                : 'SIGUIENTE PAQUETE'}
            </button>
          ) : null}
        </article>
      </aside>
    </main>
  )
}

export default App
