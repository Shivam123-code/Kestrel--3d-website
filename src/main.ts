import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import Lenis from 'lenis'
import './style.css'

import { Keyboard, PALETTE } from './keyboard'
import { Overlay } from './overlay'
import { N, activeChapter, chapterProgress, evaluateCamera, type CamFrame } from './chapters'

const DEBUG = new URLSearchParams(location.search).has('debug')
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches
const MOBILE = matchMedia('(max-width: 860px)').matches

/* ------------------------------------------------------------------ *
 * Loader
 * ------------------------------------------------------------------ */

const loader = document.createElement('div')
loader.className = 'loader'
loader.innerHTML = `<div>KESTREL 65</div><div class="bar"><i></i></div><div class="pctv">00%</div>`
document.body.appendChild(loader)
const loaderBar = loader.querySelector<HTMLElement>('.bar i')!
const loaderPct = loader.querySelector<HTMLElement>('.pctv')!
const setLoad = (v: number) => {
  loaderBar.style.width = `${Math.round(v * 100)}%`
  loaderPct.textContent = `${String(Math.round(v * 100)).padStart(2, '0')}%`
}

/* ------------------------------------------------------------------ *
 * Renderer / scene
 * ------------------------------------------------------------------ */

const canvas = document.createElement('canvas')
canvas.className = 'scene'
document.body.appendChild(canvas)

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: !MOBILE,
  alpha: true,
  powerPreference: 'high-performance',
})
renderer.setPixelRatio(Math.min(devicePixelRatio, MOBILE ? 1.5 : 2))
renderer.setSize(innerWidth, innerHeight)
renderer.outputColorSpace = THREE.SRGBColorSpace
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 0.98
renderer.shadowMap.enabled = !MOBILE
renderer.shadowMap.type = THREE.PCFSoftShadowMap

const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.05, 60)
scene.add(camera)

setLoad(0.15)

/* environment ------------------------------------------------------ */

const pmrem = new THREE.PMREMGenerator(renderer)
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.05).texture
scene.environmentIntensity = 0.34

const key = new THREE.DirectionalLight(0xfff4e6, 2.3)
key.position.set(-2.6, 4.2, 2.4)
key.castShadow = !MOBILE
key.shadow.mapSize.set(2048, 2048)
key.shadow.camera.near = 0.5
key.shadow.camera.far = 14
key.shadow.camera.left = -4
key.shadow.camera.right = 4
key.shadow.camera.top = 4
key.shadow.camera.bottom = -4
key.shadow.bias = -0.0012
key.shadow.normalBias = 0.012
scene.add(key)

const rim = new THREE.DirectionalLight(0x8fb4ff, 1.35)
rim.position.set(3.6, 1.5, -2.8)
scene.add(rim)

const bounce = new THREE.DirectionalLight(0xffcf9e, 0.5)
bounce.position.set(0.5, -2, 2)
scene.add(bounce)

scene.add(new THREE.AmbientLight(0x1b222e, 1.2))

setLoad(0.4)

/* floor ------------------------------------------------------------- */

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(24, 24),
  new THREE.ShadowMaterial({ opacity: 0.5, color: 0x000000 })
)
floor.rotation.x = -Math.PI / 2
floor.receiveShadow = true
scene.add(floor)

/* keyboard ----------------------------------------------------------- */

const kb = new Keyboard()
scene.add(kb.group)
setLoad(0.8)

/* acoustics rings ---------------------------------------------------- */

const rings = new THREE.Group()
for (let i = 0; i < 3; i++) {
  const r = new THREE.Mesh(
    new THREE.TorusGeometry(0.6, 0.004, 6, 96),
    new THREE.MeshBasicMaterial({ color: PALETTE.glow, transparent: true, opacity: 0, depthWrite: false })
  )
  r.rotation.x = -Math.PI / 2
  rings.add(r)
}
rings.position.y = 0.34
kb.tilt.add(rings)

/* ------------------------------------------------------------------ *
 * Overlay + scroll
 * ------------------------------------------------------------------ */

const overlay = new Overlay()
overlay.onColorway = (i) => kb.setColorway(i)

const lenis = new Lenis({ lerp: REDUCED ? 1 : 0.085, smoothWheel: !REDUCED })

/* ------------------------------------------------------------------ *
 * Interaction: hover / press / parallax
 * ------------------------------------------------------------------ */

const pointer = new THREE.Vector2(-10, -10)
const pointerNorm = new THREE.Vector2()
const raycaster = new THREE.Raycaster()
let hovered = -1
let clickedKey = -1
let clickedAt = -1
const parallax = { x: 0, y: 0, tx: 0, ty: 0 }

addEventListener('pointermove', (e) => {
  pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1)
  pointerNorm.set(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5)
  parallax.tx = pointerNorm.x * 0.075
  parallax.ty = pointerNorm.y * 0.045
})
addEventListener('pointerleave', () => {
  pointer.set(-10, -10)
  parallax.tx = 0
  parallax.ty = 0
})
addEventListener('pointerdown', () => {
  initAudio()
  if (hovered >= 0) {
    clickedKey = hovered
    clickedAt = performance.now()
    click()
  }
})

/* synthesized key click — filtered noise burst, no audio file */
let actx: AudioContext | null = null
let noiseBuffer: AudioBuffer | null = null
function initAudio() {
  if (actx) return
  const Ctx = window.AudioContext || (window as any).webkitAudioContext
  if (!Ctx) return
  actx = new Ctx()
  const len = Math.floor(actx.sampleRate * 0.12)
  noiseBuffer = actx.createBuffer(1, len, actx.sampleRate)
  const data = noiseBuffer.getChannelData(0)
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 6)
}
function click() {
  if (!actx || !noiseBuffer) return
  const src = actx.createBufferSource()
  src.buffer = noiseBuffer
  const filter = actx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = 1750 + Math.random() * 420
  filter.Q.value = 1.4
  const gain = actx.createGain()
  gain.gain.setValueAtTime(0.16, actx.currentTime)
  gain.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + 0.11)
  src.connect(filter).connect(gain).connect(actx.destination)
  src.start()
}

/* ------------------------------------------------------------------ *
 * Frame loop
 * ------------------------------------------------------------------ */

const camFrame: CamFrame = { pos: new THREE.Vector3(), target: new THREE.Vector3(), fov: 32 }
const camPos = new THREE.Vector3()
const camTarget = new THREE.Vector3()
const offset = new THREE.Vector3()
const anchorWorld = new THREE.Vector3()
const yAxis = new THREE.Vector3(0, 1, 0)
const rightAxis = new THREE.Vector3()

let last = performance.now()
let fpsEl: HTMLElement | null = null
if (DEBUG) {
  fpsEl = document.createElement('div')
  fpsEl.style.cssText =
    'position:fixed;right:8px;top:52px;z-index:99;font:10px monospace;color:#7fa8ff;pointer-events:none'
  document.body.appendChild(fpsEl)
}

function scrollProgress() {
  const denom = Math.max(1, (N - 1) * innerHeight)
  return Math.max(0, Math.min(1, scrollY / denom))
}

function frame(time: number) {
  const dt = Math.min(0.05, (time - last) / 1000)
  last = time
  lenis.raf(time)

  const g = scrollProgress()
  const active = activeChapter(g)
  const local = chapterProgress(g, active)
  const t = time / 1000

  applyChapterEffects(active, local, t)

  /* camera ---------------------------------------------------------- */
  evaluateCamera(g, camFrame)
  camTarget.copy(camFrame.target)
  offset.copy(camFrame.pos).sub(camTarget)

  // keep the board framed on narrow/portrait viewports
  const fit = Math.min(2.15, Math.max(1, 1.55 / camera.aspect))
  offset.multiplyScalar(fit)

  if (!REDUCED) {
    const yaw = Math.sin(t * 0.44) * 0.052 + parallax.x
    const pitch = Math.sin(t * 0.31) * 0.026 - parallax.y
    offset.applyAxisAngle(yAxis, yaw)
    rightAxis.copy(offset).cross(yAxis).normalize()
    offset.applyAxisAngle(rightAxis, pitch)
  }

  parallax.x += (parallax.tx - parallax.x) * Math.min(1, dt * 3.5)
  parallax.y += (parallax.ty - parallax.y) * Math.min(1, dt * 3.5)

  camPos.copy(camTarget).add(offset)
  camera.position.lerp(camPos, REDUCED ? 1 : Math.min(1, dt * 9))
  camera.lookAt(camTarget)
  if (Math.abs(camera.fov - camFrame.fov) > 0.01) {
    camera.fov += (camFrame.fov - camera.fov) * Math.min(1, dt * 9)
    camera.updateProjectionMatrix()
  }

  /* hover raycast ---------------------------------------------------- */
  raycaster.setFromCamera(pointer, camera)
  const hit = raycaster.intersectObject(kb.caps, false)[0] as THREE.Intersection & { instanceId?: number }
  const nextHover = hit?.instanceId ?? -1
  if (nextHover !== hovered) hovered = nextHover

  if (hovered >= 0) kb.pressTarget[hovered] += 0.012 // 1.2 mm
  if (clickedKey >= 0) {
    const since = (time - clickedAt) / 1000
    if (since < 0.09) kb.pressTarget[clickedKey] += 0.04
    else clickedKey = -1
  }

  kb.stepSprings(dt)
  kb.updateColors()

  /* overlay ---------------------------------------------------------- */
  overlay.update(g, active, local)
  overlay.callouts.forEach((c, i) => {
    const visible = c.chapters.includes(active) && local > 0.18 && local < 0.86
    anchorWorld.set(c.anchor[0], c.anchor[1], c.anchor[2])
    kb.tilt.localToWorld(anchorWorld)
    anchorWorld.project(camera)
    const x = (anchorWorld.x * 0.5 + 0.5) * innerWidth
    const y = (-anchorWorld.y * 0.5 + 0.5) * innerHeight
    overlay.setCalloutScreen(i, x, y, visible && anchorWorld.z < 1)
  })

  renderer.render(scene, camera)

  if (fpsEl) fpsEl.textContent = `${(1 / dt).toFixed(0)} fps · ch ${active} · ${(g * 100).toFixed(1)}%`
}

/* ------------------------------------------------------------------ *
 * Chapter effects
 * ------------------------------------------------------------------ */

const GROUP_ORDER = ['alpha', 'mod', 'num', 'nav'] as const
const bump = (p: number) => Math.sin(Math.PI * Math.max(0, Math.min(1, p)))
const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const hold = (p: number) => Math.min(smoothstep(0, 0.45, p), 1 - smoothstep(0.75, 1, p))

let clipActive = false

function applyChapterEffects(active: number, p: number, t: number) {
  kb.pressTarget.fill(0)
  kb.clearTints()
  kb.setLayerOffsets({ tray: 0, foam: 0, pcb: 0, plate: 0, caps: 0 })
  kb.setWireframe(0)
  kb.showSwitch(false)
  rings.children.forEach((r) => (((r as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0))

  // underglow ramps in at chapter 1 and stays lit
  kb.setGlow(active === 0 ? p * 0.35 : 1)

  if (clipActive && active !== 6) {
    kb.setClip(null, renderer)
    clipActive = false
  }

  switch (active) {
    /* 00 — wireframe key ghosts peel off the top-right corner */
    case 0: {
      const a = bump(p)
      kb.keys.forEach((k, i) => {
        if (k.x < 0.75 || k.row > 2) return
        const d = (k.x + k.z * 0.4) * 0.9
        const w = Math.max(0, Math.sin(a * Math.PI * 0.5 - d * 0.7 + 0.4))
        kb.pressTarget[i] -= w * 0.42 * a
        kb.setTint(i, w * a * 0.85)
      })
      break
    }

    /* 01 — overview, everything seated */
    case 1:
      break

    /* 02 — exploded assembly */
    case 2: {
      const s = hold(p)
      kb.setLayerOffsets({
        tray: 0,
        foam: 0.16 * s,
        pcb: 0.32 * s,
        plate: 0.52 * s,
        caps: 0.82 * s,
      })
      break
    }

    /* 03 — one cap lifts, the switch underneath travels 4 mm */
    case 3: {
      const i = kb.focusKeyIndex()
      const s = hold(p)
      kb.pressTarget[i] -= 0.22 * s
      kb.showSwitch(s > 0.05)
      const travel = (0.5 - 0.5 * Math.cos(t * 3.4)) * 4 * s
      kb.animateSwitch(travel)
      kb.setTint(i, s * 0.5)
      break
    }

    /* 04 — key groups light in a wave */
    case 4: {
      const s = hold(p)
      const cursor = p * 4.6
      kb.keys.forEach((k, i) => {
        const gi = GROUP_ORDER.indexOf(k.group as any)
        const stagger = gi + (k.col / 16) * 0.85
        const w = Math.max(0, 1 - Math.abs(cursor - stagger) * 1.5)
        kb.setTint(i, w * s)
        kb.pressTarget[i] -= w * s * 0.012
      })
      break
    }

    /* 05 — mesh dissolves into topology and back */
    case 5:
      kb.setWireframe(bump(p) * 0.95)
      break

    /* 06 — clipping plane sweeps the case */
    case 6: {
      const s = smoothstep(0.08, 0.92, p)
      kb.setClip(-1.85 + s * 3.7, renderer)
      clipActive = true
      break
    }

    /* 07 — finishes; slow beauty hold, swatches drive the material */
    case 7:
      break

    /* 08 — acoustics: rings pulse out of the board */
    case 8: {
      const s = hold(p)
      rings.children.forEach((r, i) => {
        const phase = (t * 0.55 + i / 3) % 1
        const mesh = r as THREE.Mesh
        mesh.scale.setScalar(0.35 + phase * 2.6)
        ;(mesh.material as THREE.MeshBasicMaterial).opacity = (1 - phase) * 0.5 * s
      })
      const wave = kb.keys.length
      for (let i = 0; i < wave; i++) {
        const k = kb.keys[i]
        const d = Math.hypot(k.x, k.z)
        const w = Math.max(0, Math.sin(t * 2.4 - d * 3.2))
        kb.pressTarget[i] -= w * 0.006 * s
      }
      break
    }

    /* 09 — reserve */
    case 9:
      break
  }
}

/* ------------------------------------------------------------------ *
 * Resize / lifecycle
 * ------------------------------------------------------------------ */

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  renderer.setSize(innerWidth, innerHeight)
  renderer.setPixelRatio(Math.min(devicePixelRatio, MOBILE ? 1.5 : 2))
})

document.addEventListener('visibilitychange', () => {
  if (document.hidden) renderer.setAnimationLoop(null)
  else renderer.setAnimationLoop(frame)
})

setLoad(1)
renderer.setAnimationLoop(frame)
requestAnimationFrame(() => {
  setTimeout(() => loader.classList.add('done'), 260)
})
