import type {
  Decision,
  DecisionOutcome,
  InspectionCase,
  OutcomeKind,
  RiskCategory,
} from '../shared/types'

function createOutcome(
  inspectionCase: InspectionCase,
  decision: Decision,
  kind: OutcomeKind,
  overrides: Omit<DecisionOutcome, 'caseId' | 'decision' | 'kind'>,
): DecisionOutcome {
  return {
    caseId: inspectionCase.id,
    decision,
    kind,
    ...overrides,
  }
}

function classifyRisk(risk: RiskCategory) {
  if (risk === 'dangerous') {
    return {
      positiveMoney: 140,
      positiveRep: 6,
      escalatedMoney: 110,
      escalatedRep: 5,
      falseNegativeMoney: -240,
      falseNegativeRep: -12,
    }
  }

  if (risk === 'clean') {
    return {
      positiveMoney: 100,
      positiveRep: 4,
      escalatedMoney: -30,
      escalatedRep: -1,
      falseNegativeMoney: 0,
      falseNegativeRep: 0,
    }
  }

  return {
    positiveMoney: 120,
    positiveRep: 5,
    escalatedMoney: 80,
    escalatedRep: 3,
    falseNegativeMoney: -150,
    falseNegativeRep: -8,
  }
}

export function evaluateDecision(
  inspectionCase: InspectionCase,
  decision: Decision,
): DecisionOutcome {
  const { riskCategory } = inspectionCase.truth
  const scoring = classifyRisk(riskCategory)

  if (decision === 'approve') {
    if (riskCategory === 'clean') {
      return createOutcome(inspectionCase, decision, 'correct', {
        moneyDelta: scoring.positiveMoney,
        reputationDelta: scoring.positiveRep,
        event: 'entrega-limpia',
        message: 'Paquete liberado sin incidentes. El cliente quedó feliz.',
        recommendedAction: 'Buen pulso: no todo envío raro merece castigo.',
      })
    }

    return createOutcome(inspectionCase, decision, 'false_negative', {
      moneyDelta: scoring.falseNegativeMoney,
      reputationDelta: scoring.falseNegativeRep,
      event: riskCategory === 'dangerous' ? 'incidente-mayor' : 'contrabando-pasa',
      message:
        riskCategory === 'dangerous'
          ? 'Se activó una alerta crítica. Dejaste pasar un paquete peligroso.'
          : 'El paquete salió a ruta con contenido prohibido o mal declarado.',
      recommendedAction:
        'Cuando el manifiesto y el peso no cierran, vale la pena frenar la cinta.',
    })
  }

  if (decision === 'reject') {
    if (riskCategory === 'clean') {
      return createOutcome(inspectionCase, decision, 'false_positive', {
        moneyDelta: -90,
        reputationDelta: -4,
        event: 'cliente-molesto',
        message:
          'Era un envío legítimo. Generaste devolución, queja y costo operativo.',
        recommendedAction:
          'No castigues paquetes normales solo por verse raros desde afuera.',
      })
    }

    return createOutcome(inspectionCase, decision, 'correct', {
      moneyDelta: scoring.positiveMoney,
      reputationDelta: scoring.positiveRep,
      event:
        riskCategory === 'dangerous'
          ? 'amenaza-contenida'
          : 'mercancia-intervenida',
      message:
        riskCategory === 'dangerous'
          ? 'Aislaste a tiempo un paquete peligroso.'
          : 'Intervención correcta. La red pierde una ruta hoy.',
      recommendedAction:
        'Rechazar funcionó bien cuando ya tenías señales suficientes.',
    })
  }

  if (riskCategory === 'clean') {
    return createOutcome(inspectionCase, decision, 'false_positive', {
      moneyDelta: scoring.escalatedMoney,
      reputationDelta: scoring.escalatedRep,
      event: 'apertura-innecesaria',
      message:
        'Abriste un paquete limpio. No hubo contrabando, pero sí retraso y reclamo.',
      recommendedAction:
        'Usa la apertura cuando el escaneo no resuelve dudas de verdad.',
    })
  }

  return createOutcome(inspectionCase, decision, 'escalated', {
    moneyDelta: scoring.escalatedMoney,
    reputationDelta: scoring.escalatedRep,
    event:
      riskCategory === 'dangerous'
        ? 'equipo-especial'
        : 'hallazgo-manual',
    message:
      riskCategory === 'dangerous'
        ? 'La apertura controlada confirmó riesgo alto y activó protocolo especial.'
        : 'La revisión manual confirmó mercancía irregular antes de salir a ruta.',
    recommendedAction:
      'Escalar la apertura fue una jugada segura, aunque más lenta y costosa.',
  })
}
