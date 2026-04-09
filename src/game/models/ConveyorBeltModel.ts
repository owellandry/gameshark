import * as THREE from 'three'

export const BELT_SURFACE_SPEED = 2.3
export const BELT_SURFACE_START_X = -6
export const BELT_SURFACE_TRAVEL = 12

export class ConveyorBeltModel {
  readonly root = new THREE.Group()

  private readonly slats: THREE.Mesh[] = []

  private readonly rollers: THREE.Mesh[] = []

  constructor() {
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(12.2, 0.45, 2.4),
      new THREE.MeshStandardMaterial({
        color: '#22313d',
        roughness: 0.72,
        metalness: 0.35,
      }),
    )
    deck.position.set(0, 0.48, -1)
    deck.receiveShadow = true
    this.root.add(deck)

    const railMaterial = new THREE.MeshStandardMaterial({
      color: '#32414d',
      roughness: 0.5,
      metalness: 0.42,
    })

    const leftRail = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.2, 0.16), railMaterial)
    const rightRail = leftRail.clone()
    leftRail.position.set(0, 0.78, 0.12)
    rightRail.position.set(0, 0.78, -2.12)
    this.root.add(leftRail, rightRail)

    for (let index = 0; index < 12; index += 1) {
      const slat = new THREE.Mesh(
        new THREE.BoxGeometry(0.72, 0.03, 2.04),
        new THREE.MeshStandardMaterial({
          color: index % 2 === 0 ? '#16202b' : '#1b2835',
          roughness: 0.94,
        }),
      )
      slat.position.y = 0.72
      this.slats.push(slat)
      this.root.add(slat)
    }

    for (let index = 0; index < 4; index += 1) {
      const roller = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.12, 2.06, 20),
        new THREE.MeshStandardMaterial({
          color: '#4b5b67',
          roughness: 0.45,
          metalness: 0.5,
        }),
      )
      roller.rotation.z = Math.PI / 2
      roller.position.set(-4.6 + index * 3.05, 0.61, -1)
      this.rollers.push(roller)
      this.root.add(roller)
    }
  }

  update(elapsed: number) {
    this.slats.forEach((slat, index) => {
      slat.position.x =
        BELT_SURFACE_START_X +
        ((elapsed * BELT_SURFACE_SPEED + index * 1.05) % BELT_SURFACE_TRAVEL)
    })

    this.rollers.forEach((roller, index) => {
      roller.rotation.x = elapsed * (2.4 + index * 0.1)
    })
  }
}
