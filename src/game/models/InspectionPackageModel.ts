import * as THREE from 'three'
import type {
  GameState,
  InspectionCase,
  PackageContentItem,
} from '../../shared/types'
import { createPackageLabelTexture } from './createPackageLabelTexture'
import { buildPackageLabelInfo } from './packageLabelInfo'

interface ContentVisual {
  item: PackageContentItem
  mesh: THREE.Mesh
}

function makeItemGeometry(item: PackageContentItem) {
  if (item.shape === 'cylinder') {
    return new THREE.CylinderGeometry(
      item.size[0] / 2,
      item.size[2] / 2,
      item.size[1],
      20,
    )
  }

  if (item.shape === 'capsule') {
    return new THREE.CapsuleGeometry(item.size[0] / 2, item.size[1] / 2.4, 8, 16)
  }

  if (item.shape === 'crate') {
    return new THREE.BoxGeometry(
      item.size[0],
      item.size[1],
      item.size[2],
      2,
      2,
      2,
    )
  }

  return new THREE.BoxGeometry(item.size[0], item.size[1], item.size[2])
}

export class InspectionPackageModel {
  readonly root = new THREE.Group()

  private readonly packageRoot = new THREE.Group()

  private readonly trayGroup = new THREE.Group()

  private readonly internalGroup = new THREE.Group()

  private readonly metricsGlow = new THREE.Mesh(
    new THREE.TorusGeometry(1.55, 0.035, 18, 60),
    new THREE.MeshBasicMaterial({
      color: '#54d4ff',
      transparent: true,
      opacity: 0,
    }),
  )

  private readonly xrayBeam = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 1.8, 2.2),
    new THREE.MeshBasicMaterial({
      color: '#62d1ff',
      transparent: true,
      opacity: 0,
    }),
  )

  private packageGroup: THREE.Group | null = null

  private shellMesh: THREE.Mesh | null = null

  private tapeMesh: THREE.Mesh | null = null

  private labelMesh: THREE.Mesh | null = null

  private currentCaseId: string | null = null

  private contentVisuals: ContentVisual[] = []

  private focusTarget = 0

  private focusProgress = 0

  constructor() {
    this.root.position.set(0, 1.35, 1.35)
    this.metricsGlow.rotation.x = Math.PI / 2
    this.metricsGlow.position.y = -0.55
    this.trayGroup.position.set(0, -0.25, 1.7)
    this.xrayBeam.visible = false

    const trayBase = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 0.12, 1.7),
      new THREE.MeshStandardMaterial({ color: '#0f1821', roughness: 0.9 }),
    )
    trayBase.position.y = -0.42
    this.trayGroup.add(trayBase)

    this.packageRoot.add(this.internalGroup)
    this.root.add(
      this.metricsGlow,
      this.xrayBeam,
      this.packageRoot,
      this.trayGroup,
    )
    this.trayGroup.visible = false
    this.internalGroup.visible = false
  }

  getInteractiveObjects() {
    return this.packageGroup ? [this.packageGroup] : []
  }

  setCase(inspectionCase: InspectionCase | null) {
    if (!inspectionCase) {
      this.clear()
      this.currentCaseId = null
      return
    }

    if (inspectionCase.id === this.currentCaseId) {
      return
    }

    this.clear()
    this.currentCaseId = inspectionCase.id

    const [width, height, depth] = inspectionCase.visual.size
    const labelInfo = buildPackageLabelInfo(inspectionCase)
    const packageGroup = new THREE.Group()
    const shellMesh = new THREE.Mesh(
      new THREE.BoxGeometry(width, height, depth),
      new THREE.MeshStandardMaterial({
        color: inspectionCase.visual.shellColor,
        roughness: 0.88,
        metalness: 0.06,
        transparent: true,
      }),
    )
    shellMesh.castShadow = true
    shellMesh.receiveShadow = true

    const tapeMesh = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.16, height + 0.02, depth + 0.03),
      new THREE.MeshStandardMaterial({
        color: inspectionCase.visual.tapeColor,
        roughness: 0.62,
        metalness: 0.08,
        transparent: true,
      }),
    )

    const labelMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(width * 0.52, height * 0.28),
      new THREE.MeshBasicMaterial({
        map: createPackageLabelTexture(
          inspectionCase,
          inspectionCase.visual.accentColor,
        ),
        transparent: true,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    )
    labelMesh.position.set(
      labelInfo.offsetX,
      labelInfo.offsetY,
      depth / 2 + 0.04,
    )
    labelMesh.rotation.z = labelInfo.crookedAngle
    labelMesh.renderOrder = 4

    packageGroup.add(shellMesh, tapeMesh, labelMesh)
    this.packageRoot.add(packageGroup)

    this.packageGroup = packageGroup
    this.shellMesh = shellMesh
    this.tapeMesh = tapeMesh
    this.labelMesh = labelMesh

    this.contentVisuals = inspectionCase.truth.contents.map((item, index) => {
      const mesh = new THREE.Mesh(
        makeItemGeometry(item),
        new THREE.MeshStandardMaterial({
          color: item.color,
          emissive: item.suspicious ? '#d06a4a' : '#2f4a57',
          emissiveIntensity: 0.24,
          roughness: 0.58,
          metalness: 0.1,
          transparent: true,
          opacity: 0.9,
        }),
      )
      mesh.castShadow = true
      mesh.position.set(
        index % 2 === 0 ? -0.18 : 0.28,
        -0.06 + (index % 3) * 0.18,
        index % 2 === 0 ? -0.15 : 0.16,
      )
      this.internalGroup.add(mesh)
      return { item, mesh }
    })
  }

  clear() {
    while (this.internalGroup.children.length > 0) {
      this.internalGroup.remove(this.internalGroup.children[0])
    }

    if (this.packageGroup) {
      this.packageRoot.remove(this.packageGroup)
    }

    this.packageGroup = null
    this.shellMesh = null
    this.tapeMesh = null
    this.labelMesh = null
    this.contentVisuals = []
    this.focusTarget = 0
    this.focusProgress = 0
  }

  setRotation(x: number, y: number) {
    const dampedMultiplier = 1 - this.focusProgress * 0.32
    this.packageRoot.rotation.x = x * dampedMultiplier
    this.packageRoot.rotation.y = y * dampedMultiplier
  }

  setFocused(focused: boolean) {
    this.focusTarget = focused ? 1 : 0
  }

  syncState(state: GameState) {
    this.setCase(state.currentCase)

    const isXRayVisible =
      state.inspectionStep === 'xray' || state.inspectionStep === 'manual'
    const isManualVisible = state.inspectionStep === 'manual'

    ;(this.metricsGlow.material as THREE.MeshBasicMaterial).opacity = state.metricsScanned
      ? 0.52
      : 0
    this.xrayBeam.visible = isXRayVisible
    ;(this.xrayBeam.material as THREE.MeshBasicMaterial).opacity = isXRayVisible ? 0.18 : 0
    this.trayGroup.visible = isManualVisible
    this.internalGroup.visible = isXRayVisible

    if (this.packageGroup && this.shellMesh && this.tapeMesh && this.labelMesh) {
      this.packageGroup.position.x = isManualVisible ? -1.45 : 0
      this.packageGroup.position.y = isManualVisible ? 0.22 : 0
      this.packageGroup.rotation.z = 0
      ;[
        this.shellMesh.material,
        this.tapeMesh.material,
      ].flat().forEach((material) => {
        if (!('opacity' in material)) {
          return
        }

        material.opacity = isXRayVisible ? 0.22 : 1
        material.transparent = isXRayVisible
      })

      ;[this.labelMesh.material].flat().forEach((material) => {
        if (!('opacity' in material)) {
          return
        }

        material.opacity = isManualVisible ? 0.35 : 1
        material.transparent = isManualVisible
      })
    }

    this.contentVisuals.forEach((entry, index) => {
      const resolutionBoost = state.saveProfile.upgrades.xrayResolution > 0 ? 0.6 : 0.25
      const material = entry.mesh.material as THREE.MeshStandardMaterial
      material.emissiveIntensity = entry.item.suspicious ? 0.55 + resolutionBoost : 0.18

      if (isManualVisible) {
        entry.mesh.position.set(-0.9 + index * 0.7, -0.2, 1.6 + (index % 2) * 0.22)
        entry.mesh.rotation.set(0, 0.4 + index * 0.2, 0)
      } else {
        entry.mesh.position.set(
          index % 2 === 0 ? -0.18 : 0.28,
          -0.06 + (index % 3) * 0.18,
          index % 2 === 0 ? -0.15 : 0.16,
        )
        entry.mesh.rotation.set(0, index * 0.24, 0)
      }
    })
  }

  update(elapsed: number, delta: number) {
    this.focusProgress = THREE.MathUtils.damp(
      this.focusProgress,
      this.focusTarget,
      5.8,
      delta,
    )
    this.packageRoot.position.z = THREE.MathUtils.lerp(0, 1.55, this.focusProgress)
    this.packageRoot.position.y = THREE.MathUtils.lerp(0, 0.18, this.focusProgress)
    this.packageRoot.scale.setScalar(THREE.MathUtils.lerp(1, 1.08, this.focusProgress))
    this.metricsGlow.rotation.z = elapsed * 0.7
    this.xrayBeam.scale.y = 0.85 + Math.sin(elapsed * 8) * 0.08
  }
}
