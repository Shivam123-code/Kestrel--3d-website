import * as THREE from 'three'
import { BOARD_U, ROW_ANGLE, ROW_COUNT, U, buildKeyMeta, type KeyMeta } from './layout'

export const PALETTE = {
  case: 0x16181d,
  caseHi: 0x2a2f38,
  cap: 0xd6d1c5,
  capAlt: 0xc6c0b3,
  capAccent: 0x6e655b,
  glow: 0x7fa8ff,
  pcb: 0x123044,
  plate: 0x767c86,
  foam: 0x15181d,
}

export const COLORWAYS = [
  { name: 'Graphite', case: 0x16181d, rough: 0.36, accent: 0x6e655b },
  { name: 'Midnight', case: 0x111a2b, rough: 0.3, accent: 0x4c5c7a },
  { name: 'Sand', case: 0x8a8175, rough: 0.48, accent: 0x554e44 },
  { name: 'Oxide', case: 0x5c2a20, rough: 0.42, accent: 0x7d5a3c },
  { name: 'Silver', case: 0x9aa0a8, rough: 0.22, accent: 0x5d636b },
]

const CAP_H = 0.1 // 10 mm
const CASE_H = 0.2 // 20 mm
const PLATE_Y = 0.155
const KEY_BASE_Y = 0.215

/* ------------------------------------------------------------------ *
 * Geometry helpers
 * ------------------------------------------------------------------ */

function roundedRectShape(w: number, h: number, r: number, holeW?: number, holeH?: number, holeR?: number) {
  const shape = new THREE.Shape()
  const x = -w / 2
  const y = -h / 2
  shape.moveTo(x + r, y)
  shape.lineTo(x + w - r, y)
  shape.quadraticCurveTo(x + w, y, x + w, y + r)
  shape.lineTo(x + w, y + h - r)
  shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  shape.lineTo(x + r, y + h)
  shape.quadraticCurveTo(x, y + h, x, y + h - r)
  shape.lineTo(x, y + r)
  shape.quadraticCurveTo(x, y, x + r, y)

  if (holeW && holeH) {
    const hr = holeR ?? 0.02
    const hole = new THREE.Path()
    const hx = -holeW / 2
    const hy = -holeH / 2
    hole.moveTo(hx + hr, hy)
    hole.lineTo(hx + holeW - hr, hy)
    hole.quadraticCurveTo(hx + holeW, hy, hx + holeW, hy + hr)
    hole.lineTo(hx + holeW, hy + holeH - hr)
    hole.quadraticCurveTo(hx + holeW, hy + holeH, hx + holeW - hr, hy + holeH)
    hole.lineTo(hx + hr, hy + holeH)
    hole.quadraticCurveTo(hx, hy + holeH, hx, hy + holeH - hr)
    hole.lineTo(hx, hy + hr)
    hole.quadraticCurveTo(hx, hy, hx + hr, hy)
    shape.holes.push(hole)
  }
  return shape
}

function extrudeFlat(shape: THREE.Shape, depth: number, bevel: number) {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 8,
  })
  geo.rotateX(-Math.PI / 2)
  geo.translate(0, depth, 0)
  geo.computeVertexNormals()
  return geo
}

/**
 * A single 1u keycap: tapered, superellipse-rounded, dished top.
 * Built once and reused by the InstancedMesh; non-1u keys are scaled on X.
 */
function buildKeycapGeometry() {
  const w = 0.95 * U
  const geo = new THREE.BoxGeometry(w, CAP_H, w, 6, 4, 6)
  const pos = geo.attributes.position as THREE.BufferAttribute
  const half = w / 2

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i)
    const y = pos.getY(i)
    let z = pos.getZ(i)

    // superellipse rounding in the XZ plane
    const nx = x / half
    const nz = z / half
    const mag = Math.max(Math.abs(nx), Math.abs(nz))
    if (mag > 1e-5) {
      const p = 4
      const denom = Math.pow(Math.pow(Math.abs(nx), p) + Math.pow(Math.abs(nz), p), 1 / p)
      const f = denom > 1e-5 ? mag / denom : 1
      x *= f
      z *= f
    }

    // taper toward the top
    const t = (y + CAP_H / 2) / CAP_H
    const taper = 1 - 0.26 * t
    x *= taper
    z *= taper

    let ny = y
    // dished top surface
    if (y > CAP_H / 2 - 1e-5) {
      const r2 = Math.min(1, (x * x + z * z) / (half * half * 0.55))
      ny = y - 0.013 * (1 - r2)
    }
    pos.setXYZ(i, x, ny, z)
  }
  pos.needsUpdate = true
  geo.computeVertexNormals()
  geo.translate(0, CAP_H / 2, 0) // origin at cap base
  return geo
}

/* ------------------------------------------------------------------ *
 * Legend atlas
 * ------------------------------------------------------------------ */

const ATLAS_SIZE = 2048

function buildLegendAtlas(keys: KeyMeta[]) {
  const cols = Math.ceil(Math.sqrt(keys.length))
  const cell = ATLAS_SIZE / cols
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = ATLAS_SIZE
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, ATLAS_SIZE, ATLAS_SIZE)

  const offsets = new Float32Array(keys.length * 2)
  const scales = new Float32Array(keys.length * 2)
  const pad = cell * 0.06

  keys.forEach((k, i) => {
    const cx = (i % cols) * cell
    const cy = Math.floor(i / cols) * cell

    // inset a hair so neighbouring cells never bleed through
    offsets[i * 2] = (cx + pad * 0.35) / ATLAS_SIZE
    offsets[i * 2 + 1] = 1 - (cy + cell - pad * 0.35) / ATLAS_SIZE
    scales[i * 2] = (cell - pad * 0.7) / ATLAS_SIZE
    scales[i * 2 + 1] = (cell - pad * 0.7) / ATLAS_SIZE

    if (!k.label) return

    ctx.save()
    ctx.translate(cx, cy)
    // counter-squash so wide keys don't stretch their legend
    const sx = 1 / ((k.w - 0.05) / 0.95)
    ctx.translate(cell / 2, 0)
    ctx.scale(sx, 1)
    ctx.translate(-cell / 2, 0)

    ctx.fillStyle = '#3b3b39'
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'left'

    const long = k.label.length > 2
    const mainSize = long ? cell * 0.19 : cell * 0.36
    const x = pad * 1.7

    if (k.sub) {
      ctx.font = `500 ${cell * 0.23}px "Helvetica Neue", Arial, sans-serif`
      ctx.fillText(k.sub, x, cell * 0.33)
      ctx.font = `500 ${cell * 0.23}px "Helvetica Neue", Arial, sans-serif`
      ctx.fillText(k.label, x, cell * 0.63)
    } else {
      ctx.font = `500 ${mainSize}px "Helvetica Neue", Arial, sans-serif`
      ctx.fillText(k.label, x, cell * 0.5)
    }
    ctx.restore()
  })

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  tex.needsUpdate = true
  return { tex, offsets, scales }
}

/* ------------------------------------------------------------------ *
 * Keyboard
 * ------------------------------------------------------------------ */

export interface LayerOffsets {
  tray: number
  foam: number
  pcb: number
  plate: number
  caps: number
}

export class Keyboard {
  group = new THREE.Group()
  tilt = new THREE.Group() // 8 degree typing angle
  keys: KeyMeta[]
  caps!: THREE.InstancedMesh
  capMaterial!: THREE.MeshStandardMaterial

  layers: Record<keyof LayerOffsets, THREE.Object3D> = {} as any
  private layerBaseY: Record<string, number> = {}

  private caseMats: THREE.MeshPhysicalMaterial[] = []
  private clipPlane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 10)
  private clipEnabled = false
  private cutFace!: THREE.Mesh
  private wireOverlay!: THREE.LineSegments
  private glowStrip!: THREE.Mesh
  private floorGlow!: THREE.Mesh
  switchAssembly!: THREE.Group

  // per key runtime state
  pressY: Float32Array
  pressV: Float32Array
  pressTarget: Float32Array
  private baseColors: THREE.Color[] = []
  private tintColors: THREE.Color[] = []
  private tintAmount: Float32Array

  private dummy = new THREE.Object3D()
  private tmpColor = new THREE.Color()

  constructor() {
    this.keys = buildKeyMeta()
    const n = this.keys.length
    this.pressY = new Float32Array(n)
    this.pressV = new Float32Array(n)
    this.pressTarget = new Float32Array(n)
    this.tintAmount = new Float32Array(n)

    this.group.add(this.tilt)
    this.tilt.rotation.x = THREE.MathUtils.degToRad(8)

    this.buildCase()
    this.buildCaps()
    this.buildSwitchAssembly()
    this.buildWireOverlay()
  }

  /* ---------------- case ---------------- */

  private buildCase() {
    const outerW = (BOARD_U + 0.95) * U
    const outerD = (ROW_COUNT + 0.95) * U
    const innerW = (BOARD_U + 0.2) * U
    const innerD = (ROW_COUNT + 0.2) * U

    const frameShape = roundedRectShape(outerW, outerD, 0.055, innerW, innerD, 0.02)
    const frameGeo = extrudeFlat(frameShape, CASE_H, 0.014)

    const shell = new THREE.MeshPhysicalMaterial({
      color: PALETTE.case,
      metalness: 1,
      roughness: 0.36,
      clearcoat: 0.35,
      clearcoatRoughness: 0.3,
    })
    const chamfer = new THREE.MeshPhysicalMaterial({
      color: PALETTE.caseHi,
      metalness: 1,
      roughness: 0.12,
      clearcoat: 0.6,
      clearcoatRoughness: 0.1,
    })
    this.caseMats.push(shell, chamfer)

    const frame = new THREE.Mesh(frameGeo, [shell, chamfer])
    frame.castShadow = true
    frame.receiveShadow = true

    // tray bottom
    const trayGeo = extrudeFlat(roundedRectShape(outerW * 0.995, outerD * 0.99, 0.05), 0.03, 0.006)
    const tray = new THREE.Mesh(trayGeo, shell)
    tray.castShadow = true
    tray.receiveShadow = true

    // plate / pcb / foam
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(innerW * 0.995, 0.014, innerD * 0.99),
      new THREE.MeshStandardMaterial({ color: PALETTE.plate, metalness: 1, roughness: 0.28 })
    )
    plate.receiveShadow = true

    const pcb = new THREE.Mesh(
      new THREE.BoxGeometry(innerW * 0.96, 0.01, innerD * 0.95),
      new THREE.MeshStandardMaterial({ color: PALETTE.pcb, metalness: 0.2, roughness: 0.7 })
    )
    const foam = new THREE.Mesh(
      new THREE.BoxGeometry(innerW * 0.95, 0.018, innerD * 0.94),
      new THREE.MeshStandardMaterial({ color: PALETTE.foam, metalness: 0, roughness: 1 })
    )

    // underglow strip + floor bloom
    this.glowStrip = new THREE.Mesh(
      new THREE.BoxGeometry(outerW * 0.98, 0.008, outerD * 0.97),
      new THREE.MeshBasicMaterial({ color: PALETTE.glow, transparent: true, opacity: 0 })
    )
    this.glowStrip.position.y = 0.028

    const glowTex = radialGlowTexture()
    this.floorGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(outerW * 2.2, outerD * 3.2),
      new THREE.MeshBasicMaterial({
        map: glowTex,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        color: PALETTE.glow,
      })
    )
    this.floorGlow.rotation.x = -Math.PI / 2
    this.floorGlow.position.y = 0.002

    // feet
    const footMat = new THREE.MeshStandardMaterial({ color: 0x0a0b0e, roughness: 0.9 })
    const feet = new THREE.Group()
    const fx = outerW / 2 - 0.12
    const fz = outerD / 2 - 0.1
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.014, 16), footMat)
      foot.position.set(fx * sx, 0.007, fz * sz)
      feet.add(foot)
    }

    // flat cap for the section cut so the case never reads as hollow
    this.cutFace = new THREE.Mesh(
      new THREE.PlaneGeometry(outerD, CASE_H),
      new THREE.MeshStandardMaterial({
        color: 0x3d434d,
        metalness: 0.8,
        roughness: 0.5,
        side: THREE.DoubleSide,
      })
    )
    this.cutFace.rotation.y = Math.PI / 2
    this.cutFace.position.y = CASE_H / 2
    this.cutFace.visible = false
    this.tilt.add(this.cutFace)

    // group into animatable layers
    const mk = (name: keyof LayerOffsets, y: number, ...objs: THREE.Object3D[]) => {
      const g = new THREE.Group()
      g.position.y = y
      objs.forEach((o) => g.add(o))
      this.layers[name] = g
      this.layerBaseY[name] = y
      this.tilt.add(g)
      return g
    }

    mk('tray', 0, frame, tray, feet, this.glowStrip)
    mk('foam', 0.095, foam)
    mk('pcb', 0.122, pcb)
    mk('plate', PLATE_Y, plate)

    this.tilt.add(this.floorGlow)
  }

  /* ---------------- keycaps ---------------- */

  private buildCaps() {
    const geo = buildKeycapGeometry()
    const { tex, offsets, scales } = buildLegendAtlas(this.keys)

    geo.setAttribute('aUvOffset', new THREE.InstancedBufferAttribute(offsets, 2))
    geo.setAttribute('aUvScale', new THREE.InstancedBufferAttribute(scales, 2))

    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tex,
      roughness: 0.55,
      metalness: 0.02,
      transparent: true,
      opacity: 1,
    })

    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           attribute vec2 aUvOffset;
           attribute vec2 aUvScale;
           varying vec3 vObjN;`
        )
        .replace(
          '#include <uv_vertex>',
          `#include <uv_vertex>
           vMapUv = aUvOffset + vMapUv * aUvScale;
           vObjN = normal;`
        )
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n varying vec3 vObjN;`)
        .replace(
          '#include <map_fragment>',
          `float topMask = smoothstep(0.55, 0.82, vObjN.y);
           vec4 legendTexel = texture2D( map, vMapUv );
           diffuseColor.rgb *= mix( vec3(1.0), legendTexel.rgb, topMask );`
        )
    }
    this.capMaterial = mat

    const mesh = new THREE.InstancedMesh(geo, mat, this.keys.length)
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)

    this.keys.forEach((k, i) => {
      const base = new THREE.Color(k.accent ? PALETTE.capAccent : k.row === 4 || k.row === 0 ? PALETTE.capAlt : PALETTE.cap)
      this.baseColors.push(base)
      this.tintColors.push(new THREE.Color(PALETTE.glow))
      mesh.setColorAt(i, base)
      void i
    })
    mesh.instanceColor!.needsUpdate = true

    this.caps = mesh
    const capLayer = new THREE.Group()
    capLayer.position.y = KEY_BASE_Y
    capLayer.add(mesh)
    this.layers.caps = capLayer
    this.layerBaseY.caps = KEY_BASE_Y
    this.tilt.add(capLayer)

    this.updateInstances()
  }

  /** One exposed switch, revealed under the lifted cap in the SWITCH chapter. */
  private buildSwitchAssembly() {
    const g = new THREE.Group()
    const housing = new THREE.Mesh(
      new THREE.BoxGeometry(0.135, 0.055, 0.135),
      new THREE.MeshStandardMaterial({ color: 0x2a2f37, roughness: 0.55 })
    )
    housing.position.y = 0.027
    const upper = new THREE.Mesh(
      new THREE.BoxGeometry(0.115, 0.05, 0.115),
      new THREE.MeshStandardMaterial({ color: 0x2b3038, roughness: 0.5, transparent: true, opacity: 0.9 })
    )
    upper.position.y = 0.078
    upper.name = 'upper'
    const stem = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.06, 0.05),
      new THREE.MeshStandardMaterial({ color: 0x8f3f4a, roughness: 0.45 })
    )
    stem.position.y = 0.108
    stem.name = 'stem'
    const spring = new THREE.Mesh(
      new THREE.TorusGeometry(0.026, 0.005, 6, 20),
      new THREE.MeshStandardMaterial({ color: 0xb9bec7, metalness: 1, roughness: 0.3 })
    )
    spring.rotation.x = Math.PI / 2
    spring.position.y = 0.05
    g.add(housing, upper, stem, spring)
    g.visible = false
    this.switchAssembly = g
    this.layers.plate.add(g)
  }

  private buildWireOverlay() {
    const geo = new THREE.EdgesGeometry(this.caps.geometry as THREE.BufferGeometry, 25)
    const mat = new THREE.LineBasicMaterial({ color: PALETTE.glow, transparent: true, opacity: 0 })
    const lines = new THREE.LineSegments(geo, mat)
    // reuse instancing by cloning a modest subset for the topology chapter
    const inst = new THREE.Group()
    this.keys.forEach((k) => {
      const l = lines.clone()
      l.position.set(k.x, 0, k.z)
      l.rotation.x = ROW_ANGLE[k.row]
      l.scale.x = (k.w - 0.05) / 0.95
      inst.add(l)
    })
    inst.position.y = KEY_BASE_Y
    this.wireOverlay = inst as unknown as THREE.LineSegments
    this.tilt.add(inst)
  }

  /* ---------------- runtime ---------------- */

  updateInstances() {
    const d = this.dummy
    for (let i = 0; i < this.keys.length; i++) {
      const k = this.keys[i]
      d.position.set(k.x, -this.pressY[i], k.z)
      d.rotation.set(ROW_ANGLE[k.row], 0, 0)
      d.scale.set((k.w - 0.05) / 0.95, 1, 1)
      d.updateMatrix()
      this.caps.setMatrixAt(i, d.matrix)
    }
    this.caps.instanceMatrix.needsUpdate = true
  }

  updateColors() {
    for (let i = 0; i < this.keys.length; i++) {
      const t = this.tintAmount[i]
      if (t <= 0.001) {
        this.tmpColor.copy(this.baseColors[i])
      } else {
        this.tmpColor.copy(this.baseColors[i]).lerp(this.tintColors[i], Math.min(1, t))
      }
      this.caps.setColorAt(i, this.tmpColor)
    }
    this.caps.instanceColor!.needsUpdate = true
  }

  /** Damped spring on every key. Overshoot on release is deliberate. */
  stepSprings(dt: number) {
    const stiffness = 180
    const damping = 14
    let dirty = false
    for (let i = 0; i < this.pressY.length; i++) {
      const x = this.pressY[i]
      const target = this.pressTarget[i]
      const vel = this.pressV[i]
      if (Math.abs(x - target) < 1e-5 && Math.abs(vel) < 1e-4) {
        if (this.pressY[i] !== target) {
          this.pressY[i] = target
          dirty = true
        }
        continue
      }
      const acc = -stiffness * (x - target) - damping * vel
      this.pressV[i] = vel + acc * dt
      this.pressY[i] = x + this.pressV[i] * dt
      dirty = true
    }
    if (dirty) this.updateInstances()
  }

  setPressTarget(i: number, mm: number) {
    this.pressTarget[i] = mm / 100 // mm -> world units
  }

  setTint(i: number, amount: number, color?: number) {
    this.tintAmount[i] = amount
    if (color !== undefined) this.tintColors[i].setHex(color)
  }

  clearTints() {
    this.tintAmount.fill(0)
  }

  setLayerOffsets(o: Partial<LayerOffsets>) {
    for (const key of Object.keys(o) as (keyof LayerOffsets)[]) {
      const layer = this.layers[key]
      if (layer) layer.position.y = this.layerBaseY[key] + (o[key] ?? 0)
    }
  }

  setLayerOpacity(name: keyof LayerOffsets, opacity: number) {
    this.layers[name].traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.material) return
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      mats.forEach((mm) => {
        mm.transparent = opacity < 0.999
        mm.opacity = opacity
        mm.needsUpdate = false
      })
    })
  }

  setGlow(v: number) {
    ;(this.glowStrip.material as THREE.MeshBasicMaterial).opacity = v * 0.85
    ;(this.floorGlow.material as THREE.MeshBasicMaterial).opacity = v * 0.5
  }

  setWireframe(t: number) {
    this.wireOverlay.traverse((o) => {
      const l = o as THREE.LineSegments
      if (l.material) (l.material as THREE.LineBasicMaterial).opacity = t
    })
    this.capMaterial.opacity = 1 - t * 0.93
  }

  /** x is a world-space plane offset; null disables the cut. */
  setClip(x: number | null, renderer: THREE.WebGLRenderer) {
    if (x === null) {
      if (this.clipEnabled) {
        this.caseMats.forEach((m) => {
          m.clippingPlanes = null
          m.needsUpdate = true
        })
        this.cutFace.visible = false
        this.clipEnabled = false
      }
      return
    }
    renderer.localClippingEnabled = true
    this.clipPlane.constant = x
    this.cutFace.position.x = x
    this.cutFace.visible = true
    if (!this.clipEnabled) {
      this.caseMats.forEach((m) => {
        m.clippingPlanes = [this.clipPlane]
        m.clipShadows = true
        m.needsUpdate = true
      })
      this.clipEnabled = true
    }
  }

  setColorway(index: number) {
    const cw = COLORWAYS[index]
    ;(this.caseMats[0] as THREE.MeshPhysicalMaterial).color.setHex(cw.case)
    ;(this.caseMats[0] as THREE.MeshPhysicalMaterial).roughness = cw.rough
    ;(this.caseMats[1] as THREE.MeshPhysicalMaterial).color.setHex(
      new THREE.Color(cw.case).offsetHSL(0, 0, 0.18).getHex()
    )
    this.keys.forEach((k, i) => {
      if (k.accent) this.baseColors[i].setHex(cw.accent)
    })
    this.updateColors()
  }

  /** World-space centre of a key, accounting for the board tilt. */
  keyWorldPosition(i: number, out = new THREE.Vector3()) {
    const k = this.keys[i]
    out.set(k.x, KEY_BASE_Y + 0.1 - this.pressY[i], k.z)
    this.tilt.localToWorld(out)
    return out
  }

  focusKeyIndex() {
    return this.keys.findIndex((k) => k.label === 'F' && k.group === 'alpha')
  }

  showSwitch(show: boolean) {
    this.switchAssembly.visible = show
    if (show) {
      const i = this.focusKeyIndex()
      const k = this.keys[i]
      this.switchAssembly.position.set(k.x, 0.022, k.z)
    }
  }

  animateSwitch(travelMm: number) {
    const stem = this.switchAssembly.getObjectByName('stem')!
    const upper = this.switchAssembly.getObjectByName('upper')!
    stem.position.y = 0.108 - travelMm / 100
    upper.position.y = 0.078 - travelMm / 200
  }
}

function radialGlowTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
  g.addColorStop(0, 'rgba(255,255,255,0.9)')
  g.addColorStop(0.35, 'rgba(255,255,255,0.28)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 256, 256)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}
