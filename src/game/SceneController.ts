import * as THREE from 'three'
import type { GameState } from '../shared/types'
import { BackgroundBoxesModel } from './models/BackgroundBoxesModel'
import { ConveyorBeltModel } from './models/ConveyorBeltModel'
import { InspectionPackageModel } from './models/InspectionPackageModel'

export class SceneController {
  private readonly renderer: THREE.WebGLRenderer

  private readonly scene = new THREE.Scene()

  private readonly camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100)

  private readonly clock = new THREE.Clock()

  private readonly shelfLight = new THREE.PointLight('#95e5ff', 0.8, 14)

  private readonly backgroundBoxesModel = new BackgroundBoxesModel()

  private readonly conveyorBeltModel = new ConveyorBeltModel()

  private readonly inspectionPackageModel = new InspectionPackageModel()

  private readonly raycaster = new THREE.Raycaster()

  private frameId = 0

  private elapsedTime = 0

  private isDragging = false

  private dragOrigin = new THREE.Vector2()

  private pointerDownOrigin = new THREE.Vector2()

  private rotationTarget = new THREE.Vector2(0.3, -0.35)

  private currentRotation = new THREE.Vector2(0.3, -0.35)

  private packageFocused = false

  private activeCaseId: string | null = null

  constructor(
    private readonly container: HTMLElement,
    private readonly options?: {
      onPackageFocusChange?: (focused: boolean) => void
    },
  ) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.setSize(container.clientWidth, container.clientHeight)
    this.renderer.shadowMap.enabled = true
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.container.appendChild(this.renderer.domElement)

    this.camera.position.set(0, 3.8, 8.5)
    this.camera.lookAt(0, 1.2, 0)
    this.scene.background = new THREE.Color('#0d1826')
    this.scene.fog = new THREE.Fog('#0d1826', 11, 24)

    this.buildEnvironment()
    this.installInteraction()
    this.handleResize()
    window.addEventListener('resize', this.handleResize)
    this.animate()
  }

  private buildEnvironment() {
    const ambientLight = new THREE.HemisphereLight('#7dd9ff', '#081119', 1.18)
    this.scene.add(ambientLight)

    const keyLight = new THREE.DirectionalLight('#e6f5ff', 1.5)
    keyLight.position.set(5, 8, 2)
    keyLight.castShadow = true
    keyLight.shadow.mapSize.set(2048, 2048)
    this.scene.add(keyLight)

    const amberFill = new THREE.PointLight('#ffaf63', 1.2, 18)
    amberFill.position.set(4.8, 3.2, -1.2)
    this.scene.add(amberFill)

    const cyanBack = new THREE.PointLight('#58d7ff', 1, 16)
    cyanBack.position.set(-5.4, 4.2, -3.4)
    this.scene.add(cyanBack)

    this.shelfLight.position.set(-3.5, 3.4, -2.2)
    this.scene.add(this.shelfLight)

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(22, 16),
      new THREE.MeshStandardMaterial({
        color: '#1a2734',
        roughness: 0.96,
        metalness: 0.06,
      }),
    )
    floor.rotation.x = -Math.PI / 2
    floor.receiveShadow = true
    this.scene.add(floor)

    const floorStripe = new THREE.Mesh(
      new THREE.PlaneGeometry(7.8, 0.58),
      new THREE.MeshBasicMaterial({
        color: '#ffb257',
        transparent: true,
        opacity: 0.18,
      }),
    )
    floorStripe.rotation.x = -Math.PI / 2
    floorStripe.position.set(0, 0.012, 2.46)
    this.scene.add(floorStripe)

    for (let index = 0; index < 10; index += 1) {
      const chevron = new THREE.Mesh(
        new THREE.PlaneGeometry(0.4, 0.22),
        new THREE.MeshBasicMaterial({
          color: index % 2 === 0 ? '#ffb257' : '#2a3b4d',
          transparent: true,
          opacity: 0.3,
        }),
      )
      chevron.rotation.x = -Math.PI / 2
      chevron.rotation.z = Math.PI / 4
      chevron.position.set(-3.2 + index * 0.72, 0.016, 2.46)
      this.scene.add(chevron)
    }

    const backWall = new THREE.Mesh(
      new THREE.PlaneGeometry(22, 10),
      new THREE.MeshStandardMaterial({
        color: '#152635',
        roughness: 0.9,
        metalness: 0.08,
      }),
    )
    backWall.position.set(0, 5, -4.8)
    this.scene.add(backWall)

    const glowPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 5.2),
      new THREE.MeshBasicMaterial({
        color: '#1f536f',
        transparent: true,
        opacity: 0.22,
      }),
    )
    glowPanel.position.set(0, 4.4, -4.76)
    this.scene.add(glowPanel)

    const warmPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(6.5, 3.4),
      new THREE.MeshBasicMaterial({
        color: '#a55b2f',
        transparent: true,
        opacity: 0.14,
      }),
    )
    warmPanel.position.set(4.2, 3.6, -4.72)
    this.scene.add(warmPanel)

    for (let index = 0; index < 6; index += 1) {
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 10, 0.12),
        new THREE.MeshStandardMaterial({
          color: '#233746',
          roughness: 0.62,
          metalness: 0.28,
        }),
      )
      frame.position.set(-8.5 + index * 3.4, 5, -4.6)
      this.scene.add(frame)
    }

    for (let shelfRow = 0; shelfRow < 3; shelfRow += 1) {
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(16.2, 0.14, 0.28),
        new THREE.MeshStandardMaterial({
          color: '#243747',
          roughness: 0.56,
          metalness: 0.28,
        }),
      )
      beam.position.set(0, 2.1 + shelfRow * 1.75, -4.3)
      this.scene.add(beam)
    }

    for (let rack = 0; rack < 12; rack += 1) {
      const silhouette = new THREE.Mesh(
        new THREE.BoxGeometry(
          0.8 + (rack % 3) * 0.18,
          0.9 + (rack % 4) * 0.2,
          0.72 + (rack % 2) * 0.12,
        ),
        new THREE.MeshStandardMaterial({
          color: rack % 2 === 0 ? '#31495b' : '#69482f',
          roughness: 0.88,
        }),
      )
      silhouette.position.set(-7 + rack * 1.28, 0.9 + (rack % 4) * 0.28, -4.05)
      silhouette.castShadow = true
      silhouette.receiveShadow = true
      this.scene.add(silhouette)
    }

    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(22, 12),
      new THREE.MeshStandardMaterial({
        color: '#101b27',
        roughness: 0.98,
      }),
    )
    ceiling.rotation.x = Math.PI / 2
    ceiling.position.set(0, 7.5, -0.6)
    this.scene.add(ceiling)

    for (let index = 0; index < 4; index += 1) {
      const lightBar = new THREE.Mesh(
        new THREE.BoxGeometry(5.2, 0.08, 0.18),
        new THREE.MeshBasicMaterial({
          color: index % 2 === 0 ? '#73ddff' : '#ffc07e',
        }),
      )
      lightBar.position.set(0, 6.8, -4 + index * 2.2)
      this.scene.add(lightBar)
    }

    const table = new THREE.Mesh(
      new THREE.BoxGeometry(5.3, 0.4, 3.4),
      new THREE.MeshStandardMaterial({
        color: '#2d3f4f',
        roughness: 0.58,
        metalness: 0.24,
      }),
    )
    table.position.set(0, 0.7, 1.35)
    table.receiveShadow = true
    table.castShadow = true
    this.scene.add(table)

    const tableBase = new THREE.Mesh(
      new THREE.BoxGeometry(4.3, 1.2, 2.5),
      new THREE.MeshStandardMaterial({
        color: '#182633',
        roughness: 0.9,
        metalness: 0.08,
      }),
    )
    tableBase.position.set(0, 0.2, 1.35)
    tableBase.castShadow = true
    this.scene.add(tableBase)

    const archMaterial = new THREE.MeshStandardMaterial({
      color: '#415364',
      roughness: 0.38,
      metalness: 0.58,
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
        color: '#73ddff',
        transparent: true,
        opacity: 0.5,
      }),
    )
    beamCore.position.set(0, 2.15, 1.35)
    this.scene.add(beamCore)

    const scannerHalo = new THREE.Mesh(
      new THREE.TorusGeometry(1.55, 0.06, 18, 60),
      new THREE.MeshBasicMaterial({
        color: '#ffb257',
        transparent: true,
        opacity: 0.18,
      }),
    )
    scannerHalo.rotation.x = Math.PI / 2
    scannerHalo.position.set(0, 0.84, 1.35)
    this.scene.add(scannerHalo)

    this.scene.add(
      this.conveyorBeltModel.root,
      this.backgroundBoxesModel.root,
      this.inspectionPackageModel.root,
    )
  }

  private installInteraction() {
    const element = this.renderer.domElement

    element.addEventListener('pointerdown', (event: PointerEvent) => {
      this.isDragging = true
      this.dragOrigin.set(event.clientX, event.clientY)
      this.pointerDownOrigin.set(event.clientX, event.clientY)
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
      const pointerTravel = this.pointerDownOrigin.distanceTo(
        new THREE.Vector2(event.clientX, event.clientY),
      )
      this.isDragging = false
      element.releasePointerCapture(event.pointerId)

      if (pointerTravel < 8) {
        this.handleClick(event)
      }
    })
  }

  private setPackageFocused(focused: boolean) {
    if (this.packageFocused === focused) {
      return
    }

    this.packageFocused = focused
    this.inspectionPackageModel.setFocused(focused)
    this.options?.onPackageFocusChange?.(focused)
  }

  private handleClick(event: PointerEvent) {
    const interactiveObjects = this.inspectionPackageModel.getInteractiveObjects()

    if (interactiveObjects.length === 0) {
      this.setPackageFocused(false)
      return
    }

    const bounds = this.renderer.domElement.getBoundingClientRect()
    const pointer = new THREE.Vector2(
      ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
      -((event.clientY - bounds.top) / bounds.height) * 2 + 1,
    )

    this.raycaster.setFromCamera(pointer, this.camera)
    const hits = this.raycaster.intersectObjects(interactiveObjects, true)
    this.setPackageFocused(hits.length > 0 ? !this.packageFocused : false)
  }

  private handleResize = () => {
    const width = Math.max(this.container.clientWidth, 1)
    const height = Math.max(this.container.clientHeight, 1)
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(width, height)
  }

  update(state: GameState) {
    if (state.currentCase?.id !== this.activeCaseId) {
      this.activeCaseId = state.currentCase?.id ?? null
      this.setPackageFocused(false)
    }

    if (!state.currentCase) {
      this.setPackageFocused(false)
    }
    this.inspectionPackageModel.syncState(state)
  }

  setPackageFocus(focused: boolean) {
    this.setPackageFocused(focused)
  }

  private animate = () => {
    const delta = Math.min(this.clock.getDelta(), 0.05)
    this.elapsedTime += delta
    const elapsed = this.elapsedTime

    this.currentRotation.lerp(this.rotationTarget, 1 - Math.exp(-delta * 8))
    this.inspectionPackageModel.setRotation(
      this.currentRotation.x,
      this.currentRotation.y,
    )

    this.backgroundBoxesModel.update(elapsed, delta)
    this.conveyorBeltModel.update(elapsed)
    this.inspectionPackageModel.update(elapsed, delta)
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
