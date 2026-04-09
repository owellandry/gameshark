import * as THREE from 'three'
import type {
  GameState,
  InspectionCase,
  PackageContentItem,
} from '../shared/types'

interface ContentVisual {
  item: PackageContentItem
  mesh: THREE.Mesh
}

function createLabelTexture(text: string, accentColor: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 128
  const context = canvas.getContext('2d')

  if (!context) {
    return new THREE.CanvasTexture(canvas)
  }

  context.fillStyle = '#f2ebdc'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.fillStyle = accentColor
  context.fillRect(12, 12, 72, 18)
  context.fillStyle = '#0f1720'
  context.font = 'bold 30px sans-serif'
  context.fillText(text, 18, 74)
  context.fillStyle = '#52616e'
  context.font = '18px sans-serif'
  context.fillText('MEGAENVÍOS', 18, 103)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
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

export class SceneController {
  private readonly renderer: THREE.WebGLRenderer

  private readonly scene = new THREE.Scene()

  private readonly camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100)

  private readonly clock = new THREE.Clock()

  private readonly conveyorBoxes: THREE.Mesh[] = []

  private readonly activePackageGroup = new THREE.Group()

  private readonly inspectionStage = new THREE.Group()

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

  private readonly shelfLight = new THREE.PointLight('#95e5ff', 0.8, 14)

  private currentCaseId: string | null = null

  private contentVisuals: ContentVisual[] = []

  private frameId = 0

  private isDragging = false

  private dragOrigin = new THREE.Vector2()

  private rotationTarget = new THREE.Vector2(0.3, -0.35)

  private currentRotation = new THREE.Vector2(0.3, -0.35)

  constructor(private readonly container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.setSize(container.clientWidth, container.clientHeight)
    this.renderer.shadowMap.enabled = true
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.container.appendChild(this.renderer.domElement)

    this.camera.position.set(0, 3.8, 8.5)
    this.camera.lookAt(0, 1.2, 0)
    this.scene.background = new THREE.Color('#07121c')
    this.scene.fog = new THREE.Fog('#07121c', 9, 20)

    this.buildEnvironment()
    this.installInteraction()
    this.handleResize()
    window.addEventListener('resize', this.handleResize)
    this.animate()
  }

  private buildEnvironment() {
    const ambientLight = new THREE.HemisphereLight('#9edcff', '#08131d', 1.2)
    this.scene.add(ambientLight)

    const keyLight = new THREE.DirectionalLight('#d6f2ff', 1.7)
    keyLight.position.set(4, 8, 4)
    keyLight.castShadow = true
    keyLight.shadow.mapSize.set(2048, 2048)
    this.scene.add(keyLight)

    this.shelfLight.position.set(-3.5, 3.4, -2.2)
    this.scene.add(this.shelfLight)

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(22, 16),
      new THREE.MeshStandardMaterial({ color: '#111d28', roughness: 0.98 }),
    )
    floor.rotation.x = -Math.PI / 2
    floor.receiveShadow = true
    this.scene.add(floor)

    const backWall = new THREE.Mesh(
      new THREE.PlaneGeometry(22, 10),
      new THREE.MeshStandardMaterial({ color: '#10202f', roughness: 0.95 }),
    )
    backWall.position.set(0, 5, -4.8)
    this.scene.add(backWall)

    const glowPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 4),
      new THREE.MeshBasicMaterial({
        color: '#123852',
        transparent: true,
        opacity: 0.2,
      }),
    )
    glowPanel.position.set(0, 4.6, -4.76)
    this.scene.add(glowPanel)

    const conveyor = new THREE.Mesh(
      new THREE.BoxGeometry(12, 0.45, 2.3),
      new THREE.MeshStandardMaterial({
        color: '#22313d',
        roughness: 0.72,
        metalness: 0.35,
      }),
    )
    conveyor.position.set(0, 0.48, -1)
    conveyor.receiveShadow = true
    this.scene.add(conveyor)

    const table = new THREE.Mesh(
      new THREE.BoxGeometry(5.3, 0.4, 3.4),
      new THREE.MeshStandardMaterial({
        color: '#2a3745',
        roughness: 0.66,
        metalness: 0.2,
      }),
    )
    table.position.set(0, 0.7, 1.35)
    table.receiveShadow = true
    table.castShadow = true
    this.scene.add(table)

    const tableBase = new THREE.Mesh(
      new THREE.BoxGeometry(4.3, 1.2, 2.5),
      new THREE.MeshStandardMaterial({ color: '#16232f', roughness: 0.96 }),
    )
    tableBase.position.set(0, 0.2, 1.35)
    tableBase.castShadow = true
    this.scene.add(tableBase)

    const archMaterial = new THREE.MeshStandardMaterial({
      color: '#31414f',
      roughness: 0.45,
      metalness: 0.5,
    })
    const archLeft = new THREE.Mesh(
      new THREE.BoxGeometry(0.35, 2.25, 0.35),
      archMaterial,
    )
    const archRight = archLeft.clone()
    const archTop = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 0.35, 0.35),
      archMaterial,
    )
    archLeft.position.set(-1.3, 1.65, 1.35)
    archRight.position.set(1.3, 1.65, 1.35)
    archTop.position.set(0, 2.65, 1.35)
    this.scene.add(archLeft, archRight, archTop)

    const beamCore = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 0.1, 0.12),
      new THREE.MeshBasicMaterial({
        color: '#75d8ff',
        transparent: true,
        opacity: 0.34,
      }),
    )
    beamCore.position.set(0, 2.15, 1.35)
    this.scene.add(beamCore)

    this.inspectionStage.position.set(0, 1.35, 1.35)
    this.metricsGlow.rotation.x = Math.PI / 2
    this.metricsGlow.position.y = -0.55
    this.trayGroup.position.set(0, -0.25, 1.7)

    const trayBase = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 0.12, 1.7),
      new THREE.MeshStandardMaterial({ color: '#0f1821', roughness: 0.9 }),
    )
    trayBase.position.y = -0.42
    this.trayGroup.add(trayBase)

    this.inspectionStage.add(
      this.metricsGlow,
      this.xrayBeam,
      this.activePackageGroup,
      this.trayGroup,
    )
    this.activePackageGroup.add(this.internalGroup)
    this.scene.add(this.inspectionStage)

    for (let index = 0; index < 6; index += 1) {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(
          1.1,
          0.7 + (index % 3) * 0.12,
          0.9 + (index % 2) * 0.1,
        ),
        new THREE.MeshStandardMaterial({
          color: index % 2 === 0 ? '#947357' : '#7d5d44',
          roughness: 0.9,
        }),
      )
      mesh.castShadow = true
      mesh.receiveShadow = true
      mesh.position.set(-5 + index * 2.2, 0.95, -1.05 + (index % 2) * 0.18)
      this.conveyorBoxes.push(mesh)
      this.scene.add(mesh)
    }
  }

  private installInteraction() {
    const element = this.renderer.domElement

    element.addEventListener('pointerdown', (event: PointerEvent) => {
      this.isDragging = true
      this.dragOrigin.set(event.clientX, event.clientY)
      element.setPointerCapture(event.pointerId)
    })

    element.addEventListener('pointermove', (event: PointerEvent) => {
      if (!this.isDragging) {
        return
      }

      const deltaX = event.clientX - this.dragOrigin.x
      const deltaY = event.clientY - this.dragOrigin.y
      this.dragOrigin.set(event.clientX, event.clientY)
      this.rotationTarget.y += deltaX * 0.008
      this.rotationTarget.x = THREE.MathUtils.clamp(
        this.rotationTarget.x + deltaY * 0.006,
        -0.2,
        0.7,
      )
    })

    element.addEventListener('pointerup', (event: PointerEvent) => {
      this.isDragging = false
      element.releasePointerCapture(event.pointerId)
    })
  }

  private handleResize = () => {
    const width = Math.max(this.container.clientWidth, 1)
    const height = Math.max(this.container.clientHeight, 1)
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(width, height)
  }

  private clearActivePackage() {
    while (this.internalGroup.children.length > 0) {
      this.internalGroup.remove(this.internalGroup.children[0])
    }

    while (this.activePackageGroup.children.length > 1) {
      const child = this.activePackageGroup.children[1]
      this.activePackageGroup.remove(child)
    }

    this.contentVisuals = []
  }

  private buildPackage(inspectionCase: InspectionCase) {
    this.clearActivePackage()
    this.currentCaseId = inspectionCase.id

    const [width, height, depth] = inspectionCase.visual.size
    const shellMaterial = new THREE.MeshStandardMaterial({
      color: inspectionCase.visual.shellColor,
      roughness: 0.88,
      metalness: 0.06,
    })
    const shell = new THREE.Mesh(
      new THREE.BoxGeometry(width, height, depth),
      shellMaterial,
    )
    shell.castShadow = true
    shell.receiveShadow = true

    const tape = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.16, height + 0.02, depth + 0.03),
      new THREE.MeshStandardMaterial({
        color: inspectionCase.visual.tapeColor,
        roughness: 0.62,
        metalness: 0.08,
      }),
    )

    const labelTexture = createLabelTexture(
      inspectionCase.visual.labelText,
      inspectionCase.visual.accentColor,
    )
    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(width * 0.52, height * 0.28),
      new THREE.MeshBasicMaterial({ map: labelTexture }),
    )
    label.position.set(0, 0, depth / 2 + 0.015)

    const packageGroup = new THREE.Group()
    packageGroup.add(shell, tape, label)
    this.activePackageGroup.add(packageGroup)

    const contents = inspectionCase.truth.contents.map((item, index) => {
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

    this.contentVisuals = contents
  }

  update(state: GameState) {
    if (state.currentCase && state.currentCase.id !== this.currentCaseId) {
      this.buildPackage(state.currentCase)
    }

    if (!state.currentCase && this.currentCaseId) {
      this.clearActivePackage()
      this.currentCaseId = null
    }

    const isXRayVisible =
      state.inspectionStep === 'xray' || state.inspectionStep === 'manual'
    const isManualVisible = state.inspectionStep === 'manual'

    ;(
      this.metricsGlow.material as THREE.MeshBasicMaterial
    ).opacity = state.metricsScanned ? 0.52 : 0
    ;(this.xrayBeam.material as THREE.MeshBasicMaterial).opacity = isXRayVisible
      ? 0.18
      : 0
    this.trayGroup.visible = isManualVisible
    this.internalGroup.visible = isXRayVisible

    const shell = this.activePackageGroup.children[1] as THREE.Group | undefined
    if (shell) {
      shell.position.x = isManualVisible ? -1.45 : 0
      shell.position.y = isManualVisible ? 0.22 : 0
      shell.rotation.y = isManualVisible ? -0.42 : 0

      shell.children.forEach((child: THREE.Object3D, index: number) => {
        const mesh = child as THREE.Mesh
        const materials = Array.isArray(mesh.material)
          ? mesh.material
          : [mesh.material]

        materials.forEach((material: THREE.Material) => {
          if (!('opacity' in material)) {
            return
          }

          if (index === 2) {
            material.opacity = isManualVisible ? 0.35 : 1
            material.transparent = isManualVisible
            return
          }

          material.opacity = isXRayVisible ? 0.22 : 1
          material.transparent = isXRayVisible
        })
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

  private animate = () => {
    const elapsed = this.clock.getElapsedTime()
    const delta = Math.min(this.clock.getDelta(), 0.05)

    this.currentRotation.lerp(this.rotationTarget, 1 - Math.exp(-delta * 8))
    this.activePackageGroup.rotation.y = this.currentRotation.y
    this.activePackageGroup.rotation.x = this.currentRotation.x

    this.conveyorBoxes.forEach((mesh, index) => {
      mesh.position.x = -6 + ((elapsed * 1.8 + index * 1.75) % 12)
      mesh.rotation.y = Math.sin(elapsed * 0.7 + index) * 0.08
    })

    this.metricsGlow.rotation.z = elapsed * 0.7
    this.xrayBeam.scale.y = 0.85 + Math.sin(elapsed * 8) * 0.08
    this.shelfLight.intensity = 0.72 + Math.sin(elapsed * 1.5) * 0.08

    this.renderer.render(this.scene, this.camera)
    this.frameId = window.requestAnimationFrame(this.animate)
  }

  dispose() {
    window.cancelAnimationFrame(this.frameId)
    window.removeEventListener('resize', this.handleResize)
    this.renderer.dispose()
    this.container.removeChild(this.renderer.domElement)
  }
}
