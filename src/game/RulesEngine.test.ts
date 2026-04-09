import { describe, expect, it } from 'vitest'
import { CASE_LIBRARY } from './caseLibrary'
import { evaluateDecision } from './RulesEngine'

describe('RulesEngine', () => {
  const cleanCase = CASE_LIBRARY.find((entry) => entry.id === 'arepas-legit')
  const dangerousCase = CASE_LIBRARY.find(
    (entry) => entry.id === 'bomba-artesanal',
  )

  it('rewards approving a clean package', () => {
    if (!cleanCase) {
      throw new Error('clean case missing')
    }

    const outcome = evaluateDecision(cleanCase, 'approve')

    expect(outcome.kind).toBe('correct')
    expect(outcome.moneyDelta).toBeGreaterThan(0)
  })

  it('punishes approving a dangerous package', () => {
    if (!dangerousCase) {
      throw new Error('dangerous case missing')
    }

    const outcome = evaluateDecision(dangerousCase, 'approve')

    expect(outcome.kind).toBe('false_negative')
    expect(outcome.reputationDelta).toBeLessThan(0)
  })

  it('marks opening a suspicious package as escalated', () => {
    if (!dangerousCase) {
      throw new Error('dangerous case missing')
    }

    const outcome = evaluateDecision(dangerousCase, 'open')

    expect(outcome.kind).toBe('escalated')
  })
})
