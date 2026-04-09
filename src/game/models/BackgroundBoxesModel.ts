import * as THREE from 'three'
import { BELT_SURFACE_SPEED } from './ConveyorBeltModel'

const ENTRY_X = -14.5
const EXIT_X = 12.5
const BASE_Y = 0.94
const LANE_CENTERS = [-1.46, -0.52] as const
const LANE_JITTER = 0.08
const MIN_GAP = 1.2
const MAX_GAP = 2.7
const SETTLE_DURATION = 1.25

interface BackgroundBoxActor {
  depth: number
  height: number
  lane: number
  laneOffset: number
  length: number
  mesh: THREE.Mesh
  spawnAge: number
  turnOffset: number
  x: number
}

function randomBetween(min: number, max: number) {
  return min + Math.random() * (max - min)
}

function createActor(index: number, lane: number): BackgroundBoxActor {
  const length = randomBetween(0.95, 1.38)
  const height = randomBetween(0.62, 0.95)
  const depth = randomBetween(0.54, 0.76)

  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(length, height, depth),
    new THREE.MeshStandardMaterial({
      color: index % 2 === 0 ? '#947357' : '#7d5d44',
      roughness: 0.92,
      metalness: 0.04,
    }),
  )

  mesh.castShadow = true
  mesh.receiveShadow = true

  return {
    depth,
    height,
    lane,
    laneOffset: randomBetween(-LANE_JITTER, LANE_JITTER),
    length,
    mesh,
    spawnAge: randomBetween(0.2, SETTLE_DURATION),
    turnOffset: Math.random() * Math.PI * 2,
    x: ENTRY_X,
  }
}

function respawnActor(actor: BackgroundBoxActor, spawnBehindX: number) {
  actor.length = randomBetween(0.95, 1.38)
  actor.height = randomBetween(0.62, 0.95)
  actor.depth = randomBetween(0.54, 0.76)
  actor.spawnAge = 0
  actor.laneOffset = randomBetween(-LANE_JITTER, LANE_JITTER)
  actor.turnOffset = Math.random() * Math.PI * 2
  actor.x = spawnBehindX

  actor.mesh.geometry.dispose()
  actor.mesh.geometry = new THREE.BoxGeometry(actor.length, actor.height, actor.depth)
}

export class BackgroundBoxesModel {
  readonly root = new THREE.Group()

  private readonly lanes: BackgroundBoxActor[][] = []

  constructor(count = 6) {
    const laneCounts = Array.from({ length: LANE_CENTERS.length }, () => 0)

    for (let index = 0; index < count; index += 1) {
      laneCounts[index % LANE_CENTERS.length] += 1
    }

    for (let lane = 0; lane < LANE_CENTERS.length; lane += 1) {
      const actors: BackgroundBoxActor[] = []
      let cursorX = randomBetween(-7.8, -5.1)

      for (let laneIndex = 0; laneIndex < laneCounts[lane]; laneIndex += 1) {
        const actor = createActor(laneIndex + lane * 10, lane)
        actor.x = cursorX
        cursorX -= actor.length + randomBetween(MIN_GAP, MAX_GAP)
        actors.push(actor)
        this.root.add(actor.mesh)
      }

      actors.sort((left, right) => right.x - left.x)
      this.lanes.push(actors)
    }
  }

  private updateLane(laneActors: BackgroundBoxActor[], elapsed: number, delta: number) {
    laneActors.sort((left, right) => right.x - left.x)

    for (let index = 0; index < laneActors.length; index += 1) {
      const actor = laneActors[index]
      actor.x += BELT_SURFACE_SPEED * delta
      actor.spawnAge += delta

      if (actor.x - actor.length / 2 > EXIT_X) {
        const leftmost = laneActors.reduce((candidate, current) =>
          current.x < candidate.x ? current : candidate,
        )
        const spawnGap = randomBetween(MIN_GAP, MAX_GAP)
        const spawnBehindX = leftmost.x - leftmost.length / 2 - spawnGap - actor.length / 2
        respawnActor(actor, spawnBehindX)
      }

      const front = index === 0 ? null : laneActors[index - 1]
      if (front) {
        const maximumX =
          front.x - front.length / 2 - MIN_GAP - actor.length / 2
        actor.x = Math.min(actor.x, maximumX)
      }

      const settleT = Math.min(1, actor.spawnAge / SETTLE_DURATION)
      const settleLift = (1 - settleT) * 0.16
      const settleBounce = Math.sin(settleT * Math.PI * 2.6 + actor.turnOffset) * 0.04 * (1 - settleT)

      actor.mesh.position.x = actor.x
      actor.mesh.position.y = BASE_Y + settleLift + settleBounce
      actor.mesh.position.z = LANE_CENTERS[actor.lane] + actor.laneOffset
      actor.mesh.rotation.y =
        0.015 + Math.sin(elapsed * 0.4 + actor.turnOffset) * 0.02 * settleT
      actor.mesh.rotation.z =
        Math.sin(elapsed * 0.35 + actor.turnOffset) * 0.004 +
        Math.sin(settleT * Math.PI * 2 + actor.turnOffset) * 0.03 * (1 - settleT)
    }
  }

  update(elapsed: number, delta: number) {
    this.lanes.forEach((laneActors) => this.updateLane(laneActors, elapsed, delta))
  }
}
