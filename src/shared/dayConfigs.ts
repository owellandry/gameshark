import type { DayConfig } from './types.js'

export const DAY_CONFIGS: DayConfig[] = [
  {
    day: 1,
    label: 'Día 1 · Operación Patio Norte',
    packageIds: [
      'arepas-legit',
      'tech-bricks',
      'loro-viajero',
      'farmacia-limpia',
      'partes-impresora',
      'muñecas-falsas',
      'cafe-premium',
      'bomba-artesanal',
    ],
    totalTimeSeconds: 220,
    targetAccuracy: 0.72,
    ambientMessage:
      'Primer turno en MegaEnvíos. Todo parece normal... demasiado normal.',
    upgrades: [
      {
        id: 'xrayResolution',
        name: 'Rayos X HD',
        description:
          'Aumenta el detalle del escaneo y muestra nombres más precisos.',
        cost: 180,
      },
    ],
  },
  {
    day: 2,
    label: 'Día 2 · Ruta Distrito Occidente',
    packageIds: [
      'cosmeticos-dobles',
      'camisetas-limpias',
      'vitaminas-raras',
      'celulares-ocultos',
      'tostadora-legal',
      'bujias-limpias',
      'repuestos-falsos',
      'suplementos-ilegales',
      'figuras-resina',
      'reactivos-peligrosos',
    ],
    totalTimeSeconds: 255,
    targetAccuracy: 0.76,
    ambientMessage:
      'La bodega está encendida y la red de contrabando ya probó tu turno.',
    upgrades: [
      {
        id: 'scanSpeed',
        name: 'Escáner Turbo',
        description:
          'Reduce el costo de tiempo de todos los escaneos avanzados.',
        cost: 240,
      },
    ],
  },
  {
    day: 3,
    label: 'Día 3 · Semana de Alta Alerta',
    packageIds: [
      'arepas-legit',
      'tech-bricks',
      'farmacia-limpia',
      'cosmeticos-dobles',
      'reactivos-peligrosos',
      'celulares-ocultos',
      'bomba-artesanal',
      'muñecas-falsas',
      'suplementos-ilegales',
      'cafe-premium',
      'loro-viajero',
      'figuras-resina',
    ],
    totalTimeSeconds: 300,
    targetAccuracy: 0.8,
    ambientMessage:
      'La operación llega al pico. Hoy separas la mercancía normal de la red completa.',
    upgrades: [],
  },
]
