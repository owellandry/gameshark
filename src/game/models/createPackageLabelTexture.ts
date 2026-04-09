import * as THREE from 'three'
import type { InspectionCase } from '../../shared/types'
import { buildPackageLabelInfo } from './packageLabelInfo'

interface LabelCanvasOptions {
  height?: number
  width?: number
}

function drawBarcode(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  let cursor = x
  const pattern = [2, 4, 1, 3, 2, 5, 1, 4, 2, 3, 1, 5, 2, 4, 1, 3]

  while (cursor < x + width) {
    for (const [index, unit] of pattern.entries()) {
      if (cursor >= x + width) {
        break
      }

      const barWidth = unit * 2
      context.fillStyle = index % 2 === 0 ? '#17212a' : '#52606a'
      context.fillRect(cursor, y, Math.min(barWidth, x + width - cursor), height)
      cursor += barWidth + 3
    }
  }
}

export function createPackageLabelCanvas(
  inspectionCase: InspectionCase,
  accentColor: string,
  options: LabelCanvasOptions = {},
) {
  const width = options.width ?? 1024
  const height = options.height ?? 640
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')

  if (!context) {
    return canvas
  }

  const labelInfo = buildPackageLabelInfo(inspectionCase)
  const scale = width / 1024
  const px = (value: number) => value * scale

  context.fillStyle = '#efe7d8'
  context.fillRect(0, 0, width, height)

  const paperGradient = context.createLinearGradient(0, 0, width, height)
  paperGradient.addColorStop(0, '#f6efe3')
  paperGradient.addColorStop(0.58, '#eee6d6')
  paperGradient.addColorStop(1, '#e3d8c5')
  context.fillStyle = paperGradient
  context.fillRect(0, 0, width, height)

  context.fillStyle = 'rgba(124, 97, 62, 0.08)'
  for (let stripe = 0; stripe < 18; stripe += 1) {
    context.fillRect(px(24 + stripe * 52), 0, px(8), height)
  }

  context.strokeStyle = 'rgba(15, 23, 32, 0.14)'
  context.lineWidth = px(4)
  context.strokeRect(px(12), px(12), width - px(24), height - px(24))
  context.strokeStyle = 'rgba(15, 23, 32, 0.06)'
  context.strokeRect(px(28), px(28), width - px(56), height - px(56))

  context.fillStyle = accentColor
  context.fillRect(px(40), px(36), px(230), px(28))
  context.fillStyle = '#0f1720'
  context.font = `700 ${px(40)}px "IBM Plex Sans", sans-serif`
  context.fillText(inspectionCase.visual.labelText, px(44), px(126))
  context.font = `600 ${px(24)}px "IBM Plex Sans", sans-serif`
  context.fillStyle = '#33424f'
  context.fillText('MEGAENVIOS // GUIA DE RUTA', px(44), px(170))

  context.fillStyle = '#60707d'
  context.font = `${px(18)}px "IBM Plex Mono", monospace`
  context.fillText(`TRACK ${labelInfo.trackingCode}`, px(44), px(220))
  context.fillText(`RUTA ${labelInfo.routeCode}`, px(44), px(252))
  context.fillText(`HUB ${labelInfo.hubCode}`, px(44), px(284))
  context.fillText(`SELLO ${labelInfo.sealCode}`, px(44), px(316))
  context.fillText(
    `PESO ${inspectionCase.manifest.declaredWeightKg.toFixed(1)} KG`,
    px(44),
    px(348),
  )
  context.fillText(labelInfo.printedAt, px(44), px(380))

  context.fillStyle = '#1a242b'
  context.font = `700 ${px(24)}px "IBM Plex Sans", sans-serif`
  context.fillText('DESTINO', px(524), px(88))
  context.font = `${px(22)}px "IBM Plex Sans", sans-serif`
  context.fillText(inspectionCase.manifest.recipient.slice(0, 26), px(524), px(122))
  context.font = `700 ${px(24)}px "IBM Plex Sans", sans-serif`
  context.fillText('REMITENTE', px(524), px(172))
  context.font = `${px(22)}px "IBM Plex Sans", sans-serif`
  context.fillText(inspectionCase.manifest.sender.slice(0, 26), px(524), px(206))
  context.font = `${px(17)}px "IBM Plex Sans", sans-serif`
  context.fillStyle = '#60707d'
  context.fillText(
    `DECLARA: ${inspectionCase.manifest.declaredCategory}`,
    px(524),
    px(252),
  )
  context.fillText(
    inspectionCase.manifest.declaredContents.join(', ').slice(0, 40),
    px(524),
    px(280),
  )

  context.fillStyle = 'rgba(40, 53, 64, 0.1)'
  context.fillRect(px(512), px(320), px(430), px(182))
  drawBarcode(context, px(552), px(350), px(316), px(84))
  context.fillStyle = '#33424f'
  context.font = `${px(16)}px "IBM Plex Mono", monospace`
  context.fillText(labelInfo.trackingCode, px(558), px(460))
  context.fillText(
    inspectionCase.manifest.labels.join(' / ').slice(0, 34),
    px(558),
    px(486),
  )

  context.save()
  context.translate(px(860), px(126))
  context.rotate(labelInfo.altered ? -0.18 : -0.08)
  context.strokeStyle = labelInfo.altered ? '#cf7b45' : '#5fb8d1'
  context.fillStyle = labelInfo.altered
    ? 'rgba(207, 123, 69, 0.08)'
    : 'rgba(95, 184, 209, 0.08)'
  context.lineWidth = px(6)
  context.fillRect(px(-124), px(-40), px(248), px(80))
  context.strokeRect(px(-124), px(-40), px(248), px(80))
  context.fillStyle = labelInfo.altered ? '#cf7b45' : '#5fb8d1'
  context.font = `700 ${px(30)}px "IBM Plex Sans", sans-serif`
  context.textAlign = 'center'
  context.fillText(labelInfo.alertPhrases[0], 0, px(10))
  context.restore()

  context.fillStyle = 'rgba(15, 23, 32, 0.48)'
  context.font = `${px(14)}px "IBM Plex Mono", monospace`
  context.fillText(labelInfo.alertPhrases[1], px(534), px(546))
  context.fillText(labelInfo.sealNote, px(44), px(546))

  context.fillStyle = 'rgba(15, 23, 32, 0.12)'
  context.font = `${px(13)}px "IBM Plex Mono", monospace`
  context.fillText(`LOT-${labelInfo.routeCode}-CHK`, px(44), px(574))
  context.fillText(`SCAN/${labelInfo.hubCode}/${labelInfo.sealCode}`, px(44), px(598))

  context.strokeStyle = 'rgba(15, 23, 32, 0.18)'
  context.beginPath()
  context.moveTo(px(492), px(40))
  context.lineTo(px(492), height - px(40))
  context.stroke()

  return canvas
}

export function createPackageLabelDataUrl(
  inspectionCase: InspectionCase,
  accentColor: string,
  options?: LabelCanvasOptions,
) {
  return createPackageLabelCanvas(inspectionCase, accentColor, options).toDataURL(
    'image/png',
  )
}

export function createPackageLabelTexture(
  inspectionCase: InspectionCase,
  accentColor: string,
) {
  const canvas = createPackageLabelCanvas(inspectionCase, accentColor, {
    width: 512,
    height: 320,
  })
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}
