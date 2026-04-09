import type { InspectionCase } from '../../shared/types'

export interface PackageLabelInfo {
  alertPhrases: string[]
  altered: boolean
  crookedAngle: number
  hubCode: string
  offsetX: number
  offsetY: number
  printedAt: string
  routeCode: string
  sealCode: string
  sealNote: string
  surfaceClues: string[]
  trackingCode: string
}

function hashString(value: string) {
  let hash = 2166136261

  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }

  return Math.abs(hash >>> 0)
}

function encodeLetters(value: string, length: number) {
  const letters = value.toUpperCase().replace(/[^A-Z]/g, '').padEnd(length, 'X')
  return letters.slice(0, length)
}

function encodeDigits(hash: number, length: number) {
  return String(hash % 10 ** length).padStart(length, '0')
}

function buildSurfaceClues(inspectionCase: InspectionCase) {
  const clues = new Set<string>()

  if (inspectionCase.truth.riskCategory !== 'clean') {
    clues.add('Pegante con brillo desigual en una esquina')
  }

  inspectionCase.truth.hiddenFlags.forEach((flag) => {
    if (flag.includes('doble')) {
      clues.add('Relieve raro en el cartón cerca del centro')
    }

    if (flag.includes('sello')) {
      clues.add('Tinta del sello con densidad inconsistente')
    }

    if (flag.includes('lavada')) {
      clues.add('Mancha opaca donde antes hubo otra etiqueta')
    }

    if (flag.includes('retocado')) {
      clues.add('Tipografía del lote no coincide del todo')
    }

    if (flag.includes('ventilacion')) {
      clues.add('Microperforaciones mal alineadas en un costado')
    }

    if (flag.includes('cableado') || flag.includes('detonador')) {
      clues.add('Bulto interno marca la superficie al tacto')
    }
  })

  if (inspectionCase.truth.riskCategory === 'dangerous') {
    clues.add('La cinta fue reaplicada con demasiada prisa')
  }

  if (clues.size === 0) {
    clues.add('Impresión pareja y fibras del adhesivo uniformes')
  }

  return [...clues]
}

export function buildPackageLabelInfo(
  inspectionCase: InspectionCase,
): PackageLabelInfo {
  const seedSource = [
    inspectionCase.id,
    inspectionCase.manifest.sender,
    inspectionCase.manifest.recipient,
    inspectionCase.manifest.declaredCategory,
  ].join('|')
  const hash = hashString(seedSource)
  const altered =
    inspectionCase.truth.riskCategory !== 'clean' ||
    inspectionCase.truth.hiddenFlags.length > 0

  const senderCode = encodeLetters(inspectionCase.manifest.sender, 3)
  const recipientCode = encodeLetters(inspectionCase.manifest.recipient, 3)

  return {
    alertPhrases: altered
      ? ['REVISAR SELLO', 'MICROTEXTO IRREGULAR']
      : ['GUIA LEGIBLE', 'SELLO ESTABLE'],
    altered,
    crookedAngle: ((hash % 11) - 5) * 0.02,
    hubCode: `${senderCode}-${encodeDigits(hash >> 2, 3)}`,
    offsetX: (((hash >> 5) % 5) - 2) * 0.015,
    offsetY: (((hash >> 9) % 5) - 2) * 0.012,
    printedAt: `${encodeDigits(hash >> 3, 2)}/${encodeDigits(hash >> 6, 2)} ${encodeDigits(hash >> 10, 2)}:${encodeDigits(hash >> 14, 2)}`,
    routeCode: `${senderCode}-${recipientCode}-${encodeDigits(hash >> 8, 2)}`,
    sealCode: `SV-${encodeDigits(hash >> 12, 4)}`,
    sealNote: altered
      ? 'Microcorte y reaplicación parcial del adhesivo'
      : 'Cinta uniforme con presión pareja',
    surfaceClues: buildSurfaceClues(inspectionCase),
    trackingCode: `MX-${encodeDigits(hash, 4)}-${encodeDigits(hash >> 4, 4)}`,
  }
}
