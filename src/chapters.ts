import * as THREE from 'three'

export interface Chapter {
  id: string
  num: string
  kicker: string
  title: string[]
  body: string
  meta: [string, string][]
  cam: { pos: [number, number, number]; target: [number, number, number]; fov: number }
}

export const CHAPTERS: Chapter[] = [
  {
    id: 'hero',
    num: '00',
    kicker: 'Kestrel 65 / anodised aluminium',
    title: ['KESTREL 65'],
    body: 'A 65 percent keyboard machined from one billet. Scroll to take it apart.',
    meta: [
      ['LAYOUT', '65% · 69 KEYS'],
      ['CASE', 'CNC 6063 T6'],
      ['WEIGHT', '1.42 KG'],
    ],
    cam: { pos: [4.4, 2.9, 4.8], target: [0, 0.18, 0], fov: 30 },
  },
  {
    id: 'overview',
    num: '01',
    kicker: 'Overview',
    title: ['SIXTY-NINE KEYS.', 'ONE BLOCK OF ALUMINIUM.'],
    body: 'No seams on the top surface. The bezel, the chamfer and the weight pocket are cut from a single piece.',
    meta: [
      ['PLATE', 'FR4 1.5 MM'],
      ['SWITCH', '53.5 G LINEAR'],
      ['STABILISER', 'PCB MOUNT'],
      ['TRAVEL', '4.0 MM'],
    ],
    cam: { pos: [0.5, 3.5, 6.4], target: [0, 0.12, 0], fov: 28 },
  },
  {
    id: 'assembly',
    num: '02',
    kicker: 'Assembly',
    title: ['FIVE LAYERS,', 'GASKET SEATED.'],
    body: 'Every layer floats on poron gaskets. Nothing is screwed straight through to the case.',
    meta: [
      ['01', 'TRAY'],
      ['02', 'DIFFUSER'],
      ['03', 'PCB'],
      ['04', 'TOP PLATE'],
      ['05', 'KEYCAPS'],
    ],
    cam: { pos: [4.9, 2.9, 5.5], target: [0, 0.5, 0], fov: 30 },
  },
  {
    id: 'switch',
    num: '03',
    kicker: 'Switch travel',
    title: ['4.0 MM DOWN.', '53.5 G AT BOTTOM.'],
    body: 'Linear, factory lubed, PCB mounted. Actuation at 2.0 mm with a 0.2 mm reset gap.',
    meta: [
      ['ACTUATION', '2.0 MM'],
      ['BOTTOM OUT', '4.0 MM'],
      ['FORCE', '53.5 G'],
      ['RATED', '75 M PRESSES'],
    ],
    cam: { pos: [-0.22, 0.72, 0.84], target: [-0.52, 0.3, 0.04], fov: 26 },
  },
  {
    id: 'layout',
    num: '04',
    kicker: 'Key groups',
    title: ['FOUR GROUPS.', 'ONE HAND SPAN.'],
    body: 'Alphas, modifiers, numbers and navigation. The arrow cluster stays where your fingers expect it.',
    meta: [
      ['ALPHAS', '26'],
      ['MODIFIERS', '15'],
      ['NUMBERS', '13'],
      ['NAVIGATION', '7'],
    ],
    cam: { pos: [0, 6.6, 0.55], target: [0, 0.2, 0], fov: 28 },
  },
  {
    id: 'topology',
    num: '05',
    kicker: 'Topology',
    title: ['EVERY CAP,', 'ONE DRAW CALL.'],
    body: 'Sixty-nine keycaps render as a single instanced mesh. The legends are one texture atlas.',
    meta: [
      ['INSTANCES', '69'],
      ['DRAW CALLS', '1'],
      ['ATLAS', '2048 PX'],
      ['TRIANGLES', '~24 K'],
    ],
    cam: { pos: [-4.8, 2.9, 5.2], target: [0, 0.2, 0], fov: 30 },
  },
  {
    id: 'section',
    num: '06',
    kicker: 'Section cut',
    title: ['CUT THROUGH', 'THE CASE.'],
    body: 'A clipping plane sweeps the board so you can read the wall thickness and the gasket sockets.',
    meta: [
      ['WALL', '3.0 MM'],
      ['GASKET', 'PORON 2.5 MM'],
      ['CAVITY', '11.4 MM'],
    ],
    cam: { pos: [0.55, 1.35, 5.6], target: [0, 0.16, 0], fov: 26 },
  },
  {
    id: 'finish',
    num: '07',
    kicker: 'Anodised finishes',
    title: ['FIVE FINISHES.', 'ONE ACCENT SET.'],
    body: 'Type II anodising over a bead blast. Pick a case and the accent keycaps retint with it.',
    meta: [
      ['PROCESS', 'TYPE II ANODISE'],
      ['SURFACE', 'BEAD BLAST 120'],
      ['ACCENT', 'SEATED CAP SET'],
    ],
    cam: { pos: [4.2, 2.5, 5.2], target: [0, 0.2, 0], fov: 30 },
  },
  {
    id: 'acoustics',
    num: '08',
    kicker: 'Acoustics',
    title: ['DAMPED,', 'NOT DEADENED.'],
    body: 'Two foam layers and a gasket mount pull the resonance down without killing the attack.',
    meta: [
      ['DAMPENING', 'PORON 2.5 MM'],
      ['PROFILE', 'THOCK'],
      ['RESONANCE', 'DAMPED'],
    ],
    cam: { pos: [-1.9, 0.62, 2.1], target: [0.15, 0.28, -0.1], fov: 26 },
  },
  {
    id: 'reserve',
    num: '09',
    kicker: 'Reservation',
    title: ['RESERVE', 'KESTREL 65.'],
    body: 'First run of 500. Ships in eight weeks. Deposit is fully refundable until the batch is cut.',
    meta: [
      ['RUN', '500 UNITS'],
      ['SHIPS', 'Q4'],
      ['PRICE', '$249'],
    ],
    cam: { pos: [3.6, 2.9, 5.4], target: [0, 0.18, 0], fov: 30 },
  },
]

export const N = CHAPTERS.length

const smoother = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t)

const _pa = new THREE.Vector3()
const _pb = new THREE.Vector3()
const _ta = new THREE.Vector3()
const _tb = new THREE.Vector3()

export interface CamFrame {
  pos: THREE.Vector3
  target: THREE.Vector3
  fov: number
}

/** Keyframe i is reached at the centre of chapter i's scroll band. */
export function evaluateCamera(g: number, out: CamFrame) {
  const f = g * N - 0.5
  const i = Math.floor(f)
  const a = CHAPTERS[Math.max(0, Math.min(N - 1, i))]
  const b = CHAPTERS[Math.max(0, Math.min(N - 1, i + 1))]
  const t = smoother(clamp01(f - i))

  _pa.fromArray(a.cam.pos)
  _pb.fromArray(b.cam.pos)
  _ta.fromArray(a.cam.target)
  _tb.fromArray(b.cam.target)

  out.pos.copy(_pa).lerp(_pb, t)
  out.target.copy(_ta).lerp(_tb, t)
  out.fov = a.cam.fov + (b.cam.fov - a.cam.fov) * t
  return out
}

export function activeChapter(g: number) {
  return Math.max(0, Math.min(N - 1, Math.floor(g * N)))
}

/** 0..1 progress within chapter i. */
export function chapterProgress(g: number, i: number) {
  return clamp01(g * N - i)
}
