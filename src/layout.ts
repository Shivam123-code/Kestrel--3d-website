// 65% layout table. 16u wide x 5 rows. 1u = 19.05 mm.
export type KeyGroup = 'alpha' | 'mod' | 'num' | 'nav'

export interface KeyDef {
  label: string
  sub?: string
  w?: number // width in u, default 1
  group: KeyGroup
  accent?: boolean
  id?: string
}

const a = (label: string): KeyDef => ({ label, group: 'alpha' })
const n = (label: string, sub: string): KeyDef => ({ label, sub, group: 'num' })
const m = (label: string, w = 1, accent = false): KeyDef => ({ label, w, group: 'mod', accent })
const v = (label: string, w = 1, accent = false): KeyDef => ({ label, w, group: 'nav', accent })

export const ROWS: KeyDef[][] = [
  [
    m('Esc', 1, true),
    n('1', '!'), n('2', '@'), n('3', '#'), n('4', '$'), n('5', '%'),
    n('6', '^'), n('7', '&'), n('8', '*'), n('9', '('), n('0', ')'),
    n('-', '_'), n('=', '+'),
    m('Backspace', 2, true),
    v('Del', 1, true),
  ],
  [
    m('Tab', 1.5),
    a('Q'), a('W'), a('E'), a('R'), a('T'), a('Y'), a('U'), a('I'), a('O'), a('P'),
    a('['), a(']'), m('\\', 1.5),
    v('Home', 1, true),
  ],
  [
    m('Caps Lock', 1.75),
    a('A'), a('S'), a('D'), a('F'), a('G'), a('H'), a('J'), a('K'), a('L'),
    a(';'), a("'"),
    m('Enter', 2.25, true),
    v('PgUp', 1, true),
  ],
  [
    m('Shift', 2.25),
    a('Z'), a('X'), a('C'), a('V'), a('B'), a('N'), a('M'),
    a(','), a('.'), a('/'),
    m('Shift', 1.75),
    v('↑'),
    v('PgDn', 1, true),
  ],
  [
    m('Ctrl', 1.25), m('Win', 1.25), m('Alt', 1.25),
    { label: '', w: 6.25, group: 'mod', id: 'space' },
    m('Alt'), m('Fn'), m('Ctrl', 1, true),
    v('←'), v('↓'), v('→'),
  ],
]

/** Row sculpt angle in radians. Positive tips the cap's top face toward the viewer. */
export const ROW_ANGLE = [0.145, 0.095, 0.04, -0.02, -0.075]

export const U = 0.1905 // world units per key unit (1 world unit = 100 mm)
export const ROW_COUNT = ROWS.length
export const BOARD_U = 16

export interface KeyMeta {
  index: number
  label: string
  sub?: string
  group: KeyGroup
  accent: boolean
  w: number
  row: number
  col: number
  x: number // world x, board space
  z: number // world z, board space
  id?: string
}

export function buildKeyMeta(): KeyMeta[] {
  const keys: KeyMeta[] = []
  let index = 0
  ROWS.forEach((row, r) => {
    let cursor = 0
    row.forEach((k, c) => {
      const w = k.w ?? 1
      const xU = cursor + w / 2 - BOARD_U / 2
      const zU = r + 0.5 - ROW_COUNT / 2
      keys.push({
        index: index++,
        label: k.label,
        sub: k.sub,
        group: k.group,
        accent: !!k.accent,
        w,
        row: r,
        col: c,
        x: xU * U,
        z: zU * U,
        id: k.id,
      })
      cursor += w
    })
  })
  return keys
}
